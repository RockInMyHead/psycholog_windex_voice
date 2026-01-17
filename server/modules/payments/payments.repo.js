const { db, createId } = require('../../db');
const { eq, desc, and } = require('drizzle-orm');

// Import payments schema from centralized schema location
const { payments } = require('../../db/schema');

/**
 * Payments Repository - чистый доступ к данным платежей
 * Только CRUD операции, без бизнес-логики
 */
class PaymentsRepository {
  /**
   * Получить платеж по providerPaymentId
   */
  async getByProviderPaymentId(dbOrTx = db, providerPaymentId) {
    const result = await dbOrTx.select()
      .from(payments)
      .where(eq(payments.providerPaymentId, providerPaymentId));

    return result[0] || null;
  }

  /**
   * Создать новый платеж
   */
  async createPayment(dbOrTx = db, paymentData) {
    const now = Date.now();
    const paymentId = createId();

    const data = {
      id: paymentId,
      provider: paymentData.provider || 'yookassa',
      providerPaymentId: paymentData.providerPaymentId,
      userId: paymentData.userId,
      amount: paymentData.amount,
      currency: paymentData.currency || 'RUB',
      plan: paymentData.plan,
      status: paymentData.status || 'pending',
      clientIdempotencyKey: paymentData.clientIdempotencyKey,
      createdAt: now,
      updatedAt: now,
    };

    await dbOrTx.insert(payments).values(data);
    return this.getByProviderPaymentId(dbOrTx, paymentData.providerPaymentId);
  }

  /**
   * Обновить статус платежа
   */
  async updateStatus(dbOrTx = db, providerPaymentId, status) {
    const now = Date.now();
    await dbOrTx.update(payments)
      .set({
        status,
        updatedAt: now
      })
      .where(eq(payments.providerPaymentId, providerPaymentId));
  }

  /**
   * Отметить платеж как зачисленный
   */
  async markSucceededAndCredited(dbOrTx = db, providerPaymentId) {
    const now = Date.now();
    await dbOrTx.update(payments)
      .set({
        status: 'succeeded',
        creditedAt: now,
        updatedAt: now
      })
      .where(eq(payments.providerPaymentId, providerPaymentId));
  }

  /**
   * Получить платеж по clientIdempotencyKey (для защиты от двойных кликов)
   */
  async getByClientIdempotencyKey(dbOrTx = db, clientIdempotencyKey) {
    if (!clientIdempotencyKey) return null;

    const result = await dbOrTx.select()
      .from(payments)
      .where(eq(payments.clientIdempotencyKey, clientIdempotencyKey));

    return result[0] || null;
  }

  /**
   * Создать или обновить платеж из webhook данных
   */
  async createOrUpdateFromWebhook(dbOrTx = db, webhookData) {
    const existing = await this.getByProviderPaymentId(dbOrTx, webhookData.providerPaymentId);

    if (existing) {
      // Обновляем существующий
      await this.updateStatus(dbOrTx, webhookData.providerPaymentId, webhookData.status);
      return this.getByProviderPaymentId(dbOrTx, webhookData.providerPaymentId);
    } else {
      // Создаем новый
      return this.createPayment(dbOrTx, {
        provider: 'yookassa',
        providerPaymentId: webhookData.providerPaymentId,
        userId: webhookData.userId,
        amount: webhookData.amount,
        currency: webhookData.currency || 'RUB',
        plan: webhookData.plan,
        status: webhookData.status,
      });
    }
  }

  /**
   * Получить платежи пользователя
   */
  async getUserPayments(dbOrTx = db, userId, limit = 20) {
    return dbOrTx.select()
      .from(payments)
      .where(eq(payments.userId, userId))
      .orderBy(desc(payments.createdAt))
      .limit(limit);
  }
}

module.exports = new PaymentsRepository();
