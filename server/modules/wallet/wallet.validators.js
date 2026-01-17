const Joi = require('joi');

// Схема для валидации userId в формате user_*
const userIdSchema = Joi.string()
  .min(1)
  .required()
  .messages({
    'string.min': 'userId не может быть пустым',
    'any.required': 'userId обязателен'
  });

// Схема для GET /api/wallet?userId=...
const getWalletSchema = Joi.object({
  userId: userIdSchema
});

// Схема для POST /api/wallet/topup
const topupWalletSchema = Joi.object({
  userId: userIdSchema,

  amount: Joi.number()
    .positive()
    .precision(2)
    .required()
    .messages({
      'number.positive': 'amount должен быть положительным числом',
      'number.precision': 'amount может иметь максимум 2 знака после запятой',
      'any.required': 'amount обязателен'
    }),

  meta: Joi.object()
    .optional()
    .messages({
      'object.base': 'meta должен быть объектом'
    })
});

// Схема для POST /api/wallet/debit
const debitWalletSchema = Joi.object({
  userId: userIdSchema,

  amount: Joi.number()
    .positive()
    .precision(2)
    .required()
    .messages({
      'number.positive': 'amount должен быть положительным числом',
      'number.precision': 'amount может иметь максимум 2 знака после запятой',
      'any.required': 'amount обязателен'
    }),

  reason: Joi.string()
    .valid('voice_call', 'chat', 'topup')
    .required()
    .messages({
      'any.only': 'reason должен быть одним из: voice_call, chat, topup',
      'any.required': 'reason обязателен'
    }),

  idempotencyKey: Joi.string()
    .required()
    .messages({
      'any.required': 'idempotencyKey обязателен'
    })
});

module.exports = {
  getWalletSchema,
  topupWalletSchema,
  debitWalletSchema
};
