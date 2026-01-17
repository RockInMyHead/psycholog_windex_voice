# payments — Система платежей

## Обзор

Модуль `payments` обеспечивает интеграцию с платежными системами для монетизации сервиса. Поддерживает YooKassa, автоматическое выставление счетов, возврат средств и аналитику платежей.

## Архитектура

```
payments/
├── payments.service.js    # Бизнес-логика платежей
├── payments.routes.js     # REST API
├── payments.repo.js       # Работа с БД
└── payments.validators.js # Joi схемы валидации
```

## Схема базы данных

```sql
-- Платежи
CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  yookassa_id TEXT UNIQUE,              -- ID платежа в YooKassa
  amount REAL NOT NULL,                 -- Сумма в рублях
  currency TEXT DEFAULT 'RUB',
  status TEXT NOT NULL,                 -- 'pending', 'succeeded', 'canceled', 'failed'
  description TEXT,                     -- Описание платежа
  metadata TEXT,                        -- JSON с доп. данными
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Webhook логи
CREATE TABLE payment_webhooks (
  id TEXT PRIMARY KEY,
  payment_id TEXT REFERENCES payments(id),
  event_type TEXT NOT NULL,             -- 'payment.succeeded', 'payment.canceled'
  payload TEXT NOT NULL,                -- JSON payload от YooKassa
  processed_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- Индексы
CREATE INDEX payments_user_id_idx ON payments(user_id);
CREATE INDEX payments_yookassa_id_idx ON payments(yookassa_id);
CREATE INDEX payments_status_idx ON payments(status);
```

## API Endpoints

### POST /api/payments

Создание платежа и получение ссылки на оплату.

**Запрос:**
```json
{
  "amount": 500,
  "description": "Подписка на месяц",
  "metadata": {
    "subscriptionId": "sub_abc123",
    "planId": "premium_monthly"
  }
}
```

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "paymentId": "pay_def456",
    "yookassaId": "2b1c1e8f-000f-5000-9000-1d4e4d2e9b6d",
    "amount": 500,
    "status": "pending",
    "confirmationUrl": "https://yookassa.ru/checkout/...",
    "expiresAt": 1703123456789
  }
}
```

### GET /api/payments/:paymentId

Получение статуса платежа.

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "id": "pay_def456",
    "status": "succeeded",
    "amount": 500,
    "paidAt": 1703123400000
  }
}
```

### GET /api/users/:userId/payments

История платежей пользователя.

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "payments": [
      {
        "id": "pay_def456",
        "amount": 500,
        "status": "succeeded",
        "description": "Подписка на месяц",
        "createdAt": 1703123300000,
        "paidAt": 1703123400000
      }
    ],
    "total": 1
  }
}
```

## PaymentsService — бизнес-логика

### createPayment — создание платежа

```javascript
async createPayment(userId, amount, description, metadata = {}) {
  // Валидация входных данных
  this.validatePaymentData(amount, description);

  // Создание платежа в YooKassa
  const yooPayment = await this.createYooKassaPayment(amount, description, {
    userId,
    ...metadata
  });

  // Сохранение в локальной БД
  const payment = await paymentsRepo.create({
    id: generateId(),
    userId,
    yookassaId: yooPayment.id,
    amount,
    status: 'pending',
    description,
    metadata: JSON.stringify(metadata),
    createdAt: Date.now(),
    updatedAt: Date.now()
  });

  // Логирование
  logger.structuredLog('info', 'payments', 'Payment created', null, {
    paymentId: payment.id,
    userId,
    amount,
    yookassaId: yooPayment.id
  });

  return {
    paymentId: payment.id,
    yookassaId: yooPayment.id,
    amount,
    status: 'pending',
    confirmationUrl: yooPayment.confirmation.confirmation_url,
    expiresAt: yooPayment.expires_at
  };
}
```

### processWebhook — обработка уведомлений от YooKassa

```javascript
async processWebhook(eventType, paymentData) {
  const { object } = paymentData;
  const yookassaId = object.id;
  const status = object.status;

  // Поиск платежа в БД
  const payment = await paymentsRepo.findByYookassaId(yookassaId);
  if (!payment) {
    logger.warn('Payment not found for YooKassa ID:', yookassaId);
    return;
  }

  // Обновление статуса
  await paymentsRepo.updateStatus(payment.id, status);

  // Сохранение webhook в лог
  await paymentsRepo.saveWebhook({
    paymentId: payment.id,
    eventType,
    payload: JSON.stringify(paymentData),
    processedAt: Date.now()
  });

  // Обработка успешного платежа
  if (status === 'succeeded') {
    await this.handleSuccessfulPayment(payment);
  }

  // Обработка отмены
  if (status === 'canceled') {
    await this.handleCanceledPayment(payment);
  }

  // Метрики
  metrics.incrementCounter(`payments_${status}`);
}
```

### handleSuccessfulPayment — обработка успешного платежа

```javascript
async handleSuccessfulPayment(payment) {
  const metadata = JSON.parse(payment.metadata || '{}');

  // Активация подписки
  if (metadata.subscriptionId) {
    await subscriptionsService.activate(metadata.subscriptionId);
  }

  // Начисление бонусов или кредитов
  if (metadata.bonusAmount) {
    await walletService.addCredits(payment.userId, metadata.bonusAmount);
  }

  // Отправка уведомления пользователю
  await notificationsService.sendPaymentSuccess(payment.userId, payment);

  // Логирование
  logger.structuredLog('info', 'payments', 'Payment succeeded', null, {
    paymentId: payment.id,
    userId: payment.userId,
    amount: payment.amount
  });
}
```

## Интеграция с YooKassa

### Создание платежа

```javascript
async createYooKassaPayment(amount, description, metadata) {
  const yooKassa = new YooKassa({
    shopId: process.env.YOOKASSA_SHOP_ID,
    secretKey: process.env.YOOKASSA_SECRET_KEY
  });

  try {
    const payment = await yooKassa.createPayment({
      amount: {
        value: amount.toString(),
        currency: 'RUB'
      },
      description: description.substring(0, 128), // Ограничение YooKassa
      capture: true,
      metadata: {
        ...metadata,
        service: 'psychologist'
      },
      confirmation: {
        type: 'redirect',
        return_url: `${process.env.FRONTEND_URL}/payment/success`
      },
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 часа
    });

    return payment;
  } catch (error) {
    logger.error('YooKassa payment creation failed:', error);
    throw new Error('Payment creation failed');
  }
}
```

### Валидация webhook

```javascript
validateWebhookSignature(requestBody, signature) {
  const secret = process.env.YOOKASSA_WEBHOOK_SECRET;
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(requestBody)
    .digest('hex');

  return signature === expectedSignature;
}
```

## PaymentsRepo — работа с базой данных

### Основные методы

```javascript
class PaymentsRepo {

  // Создание платежа
  async create(paymentData) {
    const result = await db.insert(payments).values(paymentData).returning();
    return result[0];
  }

  // Поиск по YooKassa ID
  async findByYookassaId(yookassaId) {
    const result = await db
      .select()
      .from(payments)
      .where(eq(payments.yookassaId, yookassaId))
      .limit(1);

    return result[0] || null;
  }

  // Обновление статуса
  async updateStatus(paymentId, status) {
    await db
      .update(payments)
      .set({
        status,
        updatedAt: Date.now(),
        ...(status === 'succeeded' && { paidAt: Date.now() })
      })
      .where(eq(payments.id, paymentId));
  }

  // Платежи пользователя
  async findByUserId(userId, limit = 20, offset = 0) {
    return await db
      .select()
      .from(payments)
      .where(eq(payments.userId, userId))
      .orderBy(desc(payments.createdAt))
      .limit(limit)
      .offset(offset);
  }

  // Сохранение webhook
  async saveWebhook(webhookData) {
    await db.insert(paymentWebhooks).values({
      id: generateId(),
      ...webhookData,
      createdAt: Date.now()
    });
  }

  // Статистика платежей
  async getStats(dateFrom = null, dateTo = null) {
    let whereClause = sql`1=1`;

    if (dateFrom) {
      whereClause = and(whereClause, gte(payments.createdAt, dateFrom));
    }
    if (dateTo) {
      whereClause = and(whereClause, lte(payments.createdAt, dateTo));
    }

    const stats = await db
      .select({
        totalAmount: sum(payments.amount),
        successfulCount: count(case(payments.status === 'succeeded')),
        pendingCount: count(case(payments.status === 'pending')),
        failedCount: count(case(payments.status === 'failed'))
      })
      .from(payments)
      .where(whereClause);

    return stats[0];
  }
}
```

## Валидация данных

### Joi схемы

```javascript
// Создание платежа
const createPaymentSchema = Joi.object({
  amount: Joi.number().min(10).max(100000).required(), // 10 руб - 100k руб
  description: Joi.string().min(1).max(255).required(),
  metadata: Joi.object().default({})
});

// Webhook от YooKassa
const yooKassaWebhookSchema = Joi.object({
  type: Joi.string().valid('notification').required(),
  event: Joi.string().valid(
    'payment.succeeded',
    'payment.canceled',
    'payment.failed'
  ).required(),
  object: Joi.object({
    id: Joi.string().required(),
    status: Joi.string().valid('succeeded', 'canceled', 'failed').required(),
    amount: Joi.object({
      value: Joi.string().required(),
      currency: Joi.string().valid('RUB').required()
    }).required()
  }).required()
});
```

## Webhook обработка

### Настройка webhook в YooKassa

```javascript
// URL для webhook: https://your-domain.com/api/payments/webhook
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const signature = req.headers['yookassa-signature'];
    const isValid = paymentsService.validateWebhookSignature(req.body, signature);

    if (!isValid) {
      return res.status(400).json({ error: 'Invalid signature' });
    }

    const payload = JSON.parse(req.body.toString());
    await paymentsService.processWebhook(payload.event, payload);

    res.json({ status: 'ok' });
  } catch (error) {
    logger.error('Webhook processing failed:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
```

## Безопасность

### Защита от фрода

```javascript
// Проверка суммы платежа
validatePaymentData(amount, description) {
  if (amount < 10 || amount > 100000) {
    throw new Error('Invalid payment amount');
  }

  if (!description || description.length > 255) {
    throw new Error('Invalid payment description');
  }
}

// Ограничение частоты платежей
async checkPaymentRateLimit(userId) {
  const recentPayments = await paymentsRepo.countRecentPayments(
    userId,
    Date.now() - 60 * 60 * 1000 // Последний час
  );

  if (recentPayments > 5) { // Макс 5 платежей в час
    throw new Error('Payment rate limit exceeded');
  }
}
```

## Мониторинг и метрики

### Метрики платежей

```javascript
// В createPayment
metrics.incrementCounter('payments_created');
metrics.recordGauge('pending_payments', await this.getPendingCount());

// В processWebhook
if (status === 'succeeded') {
  metrics.incrementCounter('payments_succeeded');
  metrics.recordTiming('payment_processing_time',
    Date.now() - payment.createdAt);
} else if (status === 'failed') {
  metrics.incrementCounter('payments_failed');
}
```

### Финансовые метрики

```javascript
async getRevenueStats(period = 'month') {
  const dateFrom = getDateFromPeriod(period);

  const stats = await paymentsRepo.getRevenueStats(dateFrom);

  return {
    totalRevenue: stats.totalRevenue,
    successfulPayments: stats.successfulCount,
    averagePayment: stats.totalRevenue / stats.successfulCount,
    conversionRate: (stats.successfulCount / stats.totalCount) * 100
  };
}
```

## Тестирование

### Unit тесты

```javascript
describe('PaymentsService', () => {
  test('should create payment successfully', async () => {
    // Mock YooKassa
    const mockYooPayment = {
      id: 'yoo_123',
      confirmation: { confirmation_url: 'https://yookassa.ru/pay' },
      expires_at: '2024-01-01T00:00:00Z'
    };

    yooKassa.createPayment.mockResolvedValue(mockYooPayment);

    const result = await paymentsService.createPayment(
      'user123',
      500,
      'Test payment'
    );

    expect(result.paymentId).toBeDefined();
    expect(result.confirmationUrl).toBe('https://yookassa.ru/pay');
  });

  test('should process successful webhook', async () => {
    const webhookData = {
      event: 'payment.succeeded',
      object: {
        id: 'yoo_123',
        status: 'succeeded',
        amount: { value: '500.00', currency: 'RUB' }
      }
    };

    await paymentsService.processWebhook('payment.succeeded', webhookData);

    const payment = await paymentsRepo.findByYookassaId('yoo_123');
    expect(payment.status).toBe('succeeded');
  });
});
```

### Integration тесты

```javascript
describe('Payments Flow', () => {
  test('complete payment lifecycle', async ({ request }) => {
    // Создание платежа
    const createResponse = await request.post('/api/payments', {
      headers: { Authorization: 'Bearer test-token' },
      data: { amount: 500, description: 'Test payment' }
    });

    expect(createResponse.status).toBe(200);
    const { paymentId, confirmationUrl } = createResponse.data;

    // Имитация оплаты через YooKassa webhook
    const webhookResponse = await request.post('/api/payments/webhook', {
      headers: { 'yookassa-signature': 'valid-signature' },
      data: {
        event: 'payment.succeeded',
        object: {
          id: createResponse.data.yookassaId,
          status: 'succeeded'
        }
      }
    });

    expect(webhookResponse.status).toBe(200);

    // Проверка статуса платежа
    const statusResponse = await request.get(`/api/payments/${paymentId}`, {
      headers: { Authorization: 'Bearer test-token' }
    });

    expect(statusResponse.data.status).toBe('succeeded');
  });
});
```

## Расширение функциональности

### Поддержка других платежных систем

```javascript
// Абстрактный интерфейс платежного провайдера
class PaymentProvider {
  async createPayment(amount, description, metadata) { /* abstract */ }
  async processWebhook(payload) { /* abstract */ }
  async refund(paymentId, amount) { /* abstract */ }
}

// Реализация для разных провайдеров
class YooKassaProvider extends PaymentProvider {
  // YooKassa specific logic
}

class StripeProvider extends PaymentProvider {
  // Stripe specific logic
}
```

### Автоматические платежи

```javascript
// Регулярные платежи по подписке
async processRecurringPayment(subscriptionId) {
  const subscription = await subscriptionsRepo.findById(subscriptionId);

  // Создание платежа без подтверждения пользователя
  const payment = await this.createAutoPayment(
    subscription.userId,
    subscription.amount,
    `Регулярный платеж за подписку ${subscription.id}`,
    { subscriptionId }
  );

  return payment;
}
```

Этот модуль обеспечивает надежную и безопасную обработку платежей с интеграцией в YooKassa, автоматической обработкой webhook и полным аудитом финансовых операций.