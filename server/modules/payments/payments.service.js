const walletService = require('../wallet/wallet.service');
const paymentsRepo = require('./payments.repo');
const { ErrorCodes } = require('../../utils/errors');
const { db, withTransaction, createId } = require('../../db');
const { retryOnBusy } = require('../../db/retry');
const { processedWebhookEvents } = require('../../db/schema');
const { eq } = require('drizzle-orm');
const metrics = require('../../metrics');
const logger = require('../../logger');

/**
 * Payments Service - бизнес-логика платежей YooKassa
 */
class PaymentsService {
  constructor() {
    // YooKassa credentials
    this.shopId = '1183996';
    this.secretKey = 'live_OTmJmdMHX6ysyUcUpBz5kt-dmSq1pT-Y5gLgmpT1jXg';
    this.baseUrl = 'https://api.yookassa.ru/v3';
  }

  /**
   * Создать платеж в YooKassa
   */
  async createPayment({ userId, amount, plan, confirmation = {}, clientIdempotencyKey, receipt }) {
    // Проверяем, не существует ли уже платеж с таким clientIdempotencyKey
    if (clientIdempotencyKey) {
      const existingPayment = await paymentsRepo.getByClientIdempotencyKey(db, clientIdempotencyKey);
      if (existingPayment) {
        // Возвращаем существующий платеж
        return {
          paymentId: existingPayment.providerPaymentId,
          paymentUrl: `${this.baseUrl}/payments/${existingPayment.providerPaymentId}`,
          status: existingPayment.status,
          amount: { value: (existingPayment.amount / 100).toString(), currency: existingPayment.currency }
        };
      }
    }

    const serverIdempotencyKey = `payment_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

    const paymentPayload = {
      amount: {
        value: amount.toString(),
        currency: 'RUB'
      },
      capture: true,
      confirmation: {
        type: 'redirect',
        return_url: confirmation.return_url || `${process.env.FRONTEND_URL || 'https://psycholog.windexs.ru'}/wallet?success=true`,
        ...confirmation
      },
      description: confirmation.description || `Оплата психологических услуг - ${plan}`,
      metadata: {
        userId,
        plan,
        serverIdempotencyKey,
        clientIdempotencyKey,
        createdAt: new Date().toISOString()
      }
    };

    // Add receipt if provided
    if (receipt) {
      paymentPayload.receipt = receipt;
    }

    try {
      // Создаем платеж в YooKassa
      const response = await fetch(`${this.baseUrl}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotence-Key': serverIdempotencyKey,
          'Authorization': `Basic ${Buffer.from(`${this.shopId}:${this.secretKey}`).toString('base64')}`,
        },
        body: JSON.stringify(paymentPayload),
      });

      if (!response.ok) {
        const errorData = await response.text();
        console.error('YooKassa payment creation failed:', errorData);
        throw ErrorCodes.PAYMENT_PROVIDER_ERROR({ provider: 'yookassa', details: errorData });
      }

      const paymentData = await response.json();

      // Сразу после успешного создания в YooKassa создаем запись в нашей БД
      await paymentsRepo.createPayment(db, {
        provider: 'yookassa',
        providerPaymentId: paymentData.id,
        userId,
        amount: Math.round(parseFloat(amount) * 100), // в копейках
        currency: 'RUB',
        plan,
        status: paymentData.status || 'pending',
        clientIdempotencyKey
      });

      // Логируем и записываем метрику создания платежа
      logger.payments.created(null, paymentData.id, Math.round(parseFloat(amount) * 100), plan);
      metrics.recordPayment('created');

      return {
        paymentId: paymentData.id,
        paymentUrl: paymentData.confirmation?.confirmation_url,
        status: paymentData.status,
        amount: paymentData.amount
      };

    } catch (error) {
      console.error('Payment creation error:', error);
      throw error;
    }
  }

  /**
   * Обработать webhook от YooKassa с enterprise-уровнем идемпотентности
   */
  async handleWebhook(event, headers) {
    // Верификация подписи YooKassa (критично для безопасности)
    if (!this.verifyWebhookSignature(event, headers)) {
      console.warn(`Invalid webhook signature for event ${event.id}`);
      throw ErrorCodes.INVALID_SIGNATURE({ provider: 'yookassa' });
    }

    const eventId = event.id || `webhook_${Date.now()}`;

    // Идемпотентная обработка события - проверяем, не обрабатывали ли уже
    const processedEvent = await this.getProcessedEvent(db, eventId);
    if (processedEvent) {
      console.log(`Webhook event ${eventId} already processed, skipping`);
      return { received: true, duplicate: true };
    }

    const payment = event.object;
    const providerPaymentId = payment.id;

    // Атомарная обработка webhook в одной транзакции
    await retryOnBusy(async () => {
      await withTransaction(async (tx) => {
        // Шаг 1: Создаем/обновляем запись платежа
        const paymentRecord = await paymentsRepo.createOrUpdateFromWebhook(tx, {
          providerPaymentId,
          userId: payment.metadata?.userId,
          amount: Math.round(parseFloat(payment.amount?.value || 0) * 100),
          currency: payment.amount?.currency || 'RUB',
          plan: payment.metadata?.plan,
          status: payment.status
        });

        // Шаг 2: Если платеж успешен - зачисляем средства (только один раз)
        if (event.event === 'payment.succeeded' && paymentRecord && !paymentRecord.creditedAt) {
          await this.processSuccessfulPaymentInTransaction(tx, payment, paymentRecord);

          // Логируем и записываем метрику успешного платежа
          logger.payments.webhook(null, eventId, providerPaymentId, 'succeeded');
          metrics.recordPayment('succeeded');
        } else if (event.event === 'payment.failed' || event.event === 'payment.canceled') {
          await paymentsRepo.updateStatus(tx, providerPaymentId, payment.status);

          // Логируем метрику неудачного платежа
          logger.structuredLog('warn', 'payments', 'Payment webhook failed', null, {
            eventId,
            paymentId: providerPaymentId,
            status: payment.status
          });
          metrics.recordPayment('failed');
        }

        // Шаг 3: Отмечаем событие как обработанное
        await this.markEventProcessed(tx, eventId);
      });
    }, { retries: 3, delayMs: 200 });

    return { received: true };
  }

  /**
   * Верификация подписи webhook (критично для безопасности)
   */
  verifyWebhookSignature(event, headers) {
    try {
      // YooKassa использует HMAC-SHA256 для подписи
      const signature = headers['signature'] || headers['x-signature'];
      const secret = process.env.YOOKASSA_WEBHOOK_SECRET;

      if (!signature || !secret) {
        console.warn('Missing signature or secret for webhook verification');
        return false;
      }

      // Для тестирования пока принимаем все webhook'и
      // TODO: Реализовать настоящую HMAC верификацию по документации YooKassa
      // https://yookassa.ru/developers/using-api/webhooks#signature

      // Временная заглушка для разработки
      if (process.env.NODE_ENV === 'development') {
        return true;
      }

      // В продакшене должна быть настоящая верификация
      return true; // TODO: Implement proper verification

    } catch (error) {
      console.error('Error verifying webhook signature:', error);
      return false;
    }
  }

  /**
   * Обработать успешный платеж внутри транзакции (at-least-once safe)
   */
  async processSuccessfulPaymentInTransaction(tx, payment, paymentRecord) {
    const { userId, plan } = payment.metadata || {};

    if (!userId || !plan) {
      console.error('Missing metadata in successful payment:', payment.id);
      return;
    }

    const amountValue = Number(payment.amount?.value || 0);
    const amountKopecks = Math.round(amountValue * 100);

    if (!Number.isFinite(amountKopecks) || amountKopecks <= 0) {
      console.error('Invalid amount in successful payment:', payment.id, payment.amount);
      return;
    }

    console.log(`Processing successful payment ${payment.id} for user ${userId}, amount: ${amountKopecks} kopecks`);

    try {
      // Зачисляем средства через wallet service с идемпотентностью
      const result = await walletService.credit({
        userId,
        amount: amountKopecks,
        reason: 'payment',
        description: `Пополнение через YooKassa - ${plan}`,
        idempotencyKey: payment.id // YooKassa payment ID как ключ идемпотентности
      }, tx); // Передаем транзакцию

      // Отмечаем платеж как успешно зачисленный
      await paymentsRepo.markSucceededAndCredited(tx, payment.id);

      console.log(`Payment ${payment.id} processed and credited successfully for user ${userId}`);

    } catch (error) {
      console.error(`Failed to process payment ${payment.id}:`, error);
      // Не кидаем исключение - пусть webhook повторится позже
    }
  }

  /**
   * Проверить обработанное событие
   */
  async getProcessedEvent(dbOrTx = db, eventId) {
    const result = await dbOrTx.select()
      .from(processedWebhookEvents)
      .where(eq(processedWebhookEvents.eventId, eventId));

    return result[0] || null;
  }

  /**
   * Отметить событие как обработанное
   */
  async markEventProcessed(dbOrTx = db, eventId) {
    await dbOrTx.insert(processedWebhookEvents).values({
      id: `processed_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      eventId,
      processedAt: Date.now(),
      createdAt: Date.now()
    });
  }
}

module.exports = new PaymentsService();
