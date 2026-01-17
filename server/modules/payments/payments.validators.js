const Joi = require('joi');

// Схема для POST /api/payments/create
const createPaymentSchema = Joi.object({
  amount: Joi.object({
    value: Joi.string()
      .pattern(/^\d+(\.\d{1,2})?$/)
      .required()
      .messages({
        'string.pattern.base': 'amount.value должен быть строкой с числом и опционально 1-2 знаками после точки',
        'any.required': 'amount.value обязателен'
      }),

    currency: Joi.string()
      .valid('RUB')
      .required()
      .messages({
        'any.only': 'currency должен быть "RUB"',
        'any.required': 'currency обязателен'
      })
  })
  .required()
  .messages({
    'any.required': 'amount обязателен'
  }),

  confirmation: Joi.object({
    type: Joi.string()
      .valid('redirect')
      .required()
      .messages({
        'any.only': 'confirmation.type должен быть "redirect"',
        'any.required': 'confirmation.type обязателен'
      }),

    return_url: Joi.string()
      .uri()
      .required()
      .messages({
        'string.uri': 'confirmation.return_url должен быть валидным URL',
        'any.required': 'confirmation.return_url обязателен'
      })
  })
  .required()
  .messages({
    'any.required': 'confirmation обязателен'
  }),

  description: Joi.string()
    .max(128)
    .optional()
    .default('Оплата психологических услуг')
    .messages({
      'string.max': 'description не может превышать 128 символов'
    }),

  metadata: Joi.object({
    userId: Joi.string()
      .required()
      .messages({
        'any.required': 'metadata.userId обязателен'
      }),

    plan: Joi.string()
      .valid('single_session', 'four_sessions', 'meditation_monthly')
      .optional()
      .messages({
        'any.only': 'metadata.plan должен быть одним из: single_session, four_sessions, meditation_monthly'
      }),

    type: Joi.string()
      .valid('wallet_topup')
      .optional()
      .messages({
        'any.only': 'metadata.type должен быть "wallet_topup"'
      }),

    clientIdempotencyKey: Joi.string()
      .max(255)
      .optional()
      .messages({
        'string.max': 'metadata.clientIdempotencyKey не может превышать 255 символов'
      })
  })
  .or('plan', 'type')
  .required()
  .messages({
    'any.required': 'metadata обязателен'
  }),

  receipt: Joi.object({
    customer: Joi.object({
      email: Joi.string().email().required()
    }).required(),
    items: Joi.array().items(
      Joi.object({
        description: Joi.string().required(),
        quantity: Joi.number().integer().min(1).required(),
        amount: Joi.object({
          value: Joi.string().pattern(/^\d+(\.\d{1,2})?$/).required(),
          currency: Joi.string().valid('RUB').required()
        }).required(),
        vat_code: Joi.number().integer().optional(),
        payment_subject: Joi.string().valid('service', 'commodity', 'payment', 'intellectual_activity').optional(),
        payment_mode: Joi.string().valid('full_payment', 'partial_payment', 'advance', 'full_prepayment').optional()
      })
    ).min(1).required()
  }).optional()
});

module.exports = {
  createPaymentSchema
};
