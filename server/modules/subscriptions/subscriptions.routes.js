const express = require('express');
const { validateBody } = require('../../middlewares/validate');
const { sendSuccess, sendError } = require('../../middlewares/response-helper');
const database = require('../../database');
const subscriptionService = database.subscriptionService;
const Joi = require('joi');

const router = express.Router();

// Валидационная схема для создания подписки
const createSubscriptionSchema = Joi.object({
  userId: Joi.string().required(),
  plan: Joi.string().valid('free', 'premium').required(),
  yookassaPaymentId: Joi.string().optional()
});

/**
 * POST /api/subscriptions - Создать подписку
 */
router.post('/', validateBody(createSubscriptionSchema), async (req, res) => {
  try {
    console.log('Creating subscription:', { userId: req.body.userId, plan: req.body.plan });
    const { userId, plan, yookassaPaymentId } = req.body;

    const subscription = await subscriptionService.createSubscription(userId, plan, yookassaPaymentId);
    console.log('Subscription created successfully:', subscription);

    sendSuccess(res, subscription);
  } catch (error) {
    console.error('Create subscription error:', error);
    console.error('Error stack:', error.stack);
    sendError(res, 'Ошибка при создании подписки');
  }
});

/**
 * GET /api/subscriptions/user/:userId - Получить подписку пользователя
 */
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    console.log('Getting subscription for user:', userId);

    const subscription = await subscriptionService.getUserSubscription(userId);
    console.log('Subscription retrieved:', subscription);

    sendSuccess(res, subscription);
  } catch (error) {
    console.error('Get subscription error:', error);
    sendError(res, 'Ошибка при получении подписки');
  }
});

/**
 * POST /api/subscriptions/chat - Создать подписку на чат
 */
router.post('/chat', async (req, res) => {
  try {
    const { userId } = req.body;
    console.log('Creating chat subscription for user:', userId);

    // Создаем месячную подписку на чат
    const subscription = await subscriptionService.createSubscription(userId, 'chat_monthly', null);
    console.log('Chat subscription created successfully:', subscription);

    sendSuccess(res, subscription);
  } catch (error) {
    console.error('Create chat subscription error:', error);
    sendError(res, 'Ошибка при создании подписки на чат');
  }
});

module.exports = router;
