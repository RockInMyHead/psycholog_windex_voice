const express = require('express');
const { validateBody } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const paymentsService = require('./payments.service');
const { createPaymentSchema } = require('./payments.validators');

const router = express.Router();

/**
 * POST /api/payments/create - Создать платеж
 */
router.post('/create', validateBody(createPaymentSchema), async (req, res) => {
  const { amount, confirmation, description, metadata, receipt } = req.body;

  const result = await paymentsService.createPayment({
    userId: metadata.userId,
    amount: parseFloat(amount.value),
    plan: metadata.plan || metadata.type, // Support both plan and type
    confirmation: {
      ...confirmation,
      description
    },
    clientIdempotencyKey: metadata.clientIdempotencyKey,
    receipt
  });

  sendSuccess(res, result);
});

/**
 * POST /api/payments/webhook - Webhook от YooKassa
 */
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    // Парсим тело запроса как JSON
    const event = JSON.parse(req.body.toString());

    const result = await paymentsService.handleWebhook(event, req.headers);

    // Для webhook всегда возвращаем 200
    res.status(200).json(result);
  } catch (error) {
    console.error('Webhook processing error:', error);
    // Для webhook в случае ошибки тоже возвращаем 200, чтобы не было повторных вызовов
    res.status(200).json({ error: 'Webhook processing failed' });
  }
});

module.exports = router;
