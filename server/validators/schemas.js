const Joi = require('joi');

// Схема для POST /api/chat/messages
const chatMessageSchema = Joi.object({
  sessionId: Joi.string()
    .required()
    .messages({
      'any.required': 'sessionId обязателен'
    }),

  userId: Joi.string()
    .required()
    .messages({
      'any.required': 'userId обязателен'
    }),

  content: Joi.string()
    .min(1)
    .max(2000)
    .required()
    .messages({
      'string.min': 'content не может быть пустым',
      'string.max': 'content не может превышать 2000 символов',
      'any.required': 'content обязателен'
    }),

  role: Joi.string()
    .valid('user', 'assistant')
    .required()
    .messages({
      'any.only': 'role должен быть "user" или "assistant"',
      'any.required': 'role обязателен'
    })
});

// Схема для POST /api/audio/transcriptions
const audioTranscriptionSchema = Joi.object({
  // Для multipart/form-data валидация происходит в multer middleware
  // Здесь проверяем только дополнительные параметры
  language: Joi.string()
    .length(2)
    .optional()
    .messages({
      'string.length': 'language должен быть 2-х символьным кодом'
    }),

  response_format: Joi.string()
    .valid('json', 'text', 'srt', 'verbose_json', 'vtt')
    .optional()
    .messages({
      'any.only': 'response_format должен быть одним из: json, text, srt, verbose_json, vtt'
    }),

  model: Joi.string()
    .valid('whisper-1')
    .optional()
    .messages({
      'any.only': 'model должен быть "whisper-1"'
    }),

  prompt: Joi.string()
    .max(1000)
    .optional()
    .messages({
      'string.max': 'prompt не может превышать 1000 символов'
    })
});

// Схема для POST /api/audio/speech
const audioSpeechSchema = Joi.object({
  text: Joi.string()
    .min(1)
    .max(5000)
    .required()
    .messages({
      'string.min': 'text не может быть пустым',
      'string.max': 'text не может превышать 5000 символов',
      'any.required': 'text обязателен'
    }),

  voice: Joi.string()
    .default('eugene')
    .optional(),

  speed: Joi.number()
    .min(0.1)
    .max(3.0)
    .optional()
    .default(1.0)
    .messages({
      'number.min': 'speed должен быть не менее 0.1',
      'number.max': 'speed должен быть не более 3.0'
    }),

  model: Joi.string()
    .valid('silero_ru', 'silero_en', 'silero_es', 'silero_fr', 'silero_de')
    .optional()
    .default('silero_ru')
    .messages({
      'any.only': 'model должен быть одним из: silero_ru, silero_en, silero_es, silero_fr, silero_de'
    }),

  emotion: Joi.string()
    .valid('neutral', 'happy', 'sad', 'angry')
    .optional()
    .default('neutral'),

  format: Joi.string()
    .valid('wav', 'mp3')
    .optional()
    .default('wav')
});

// Схема для POST /api/wallet/debit
const walletDebitSchema = Joi.object({
  userId: Joi.string()
    .required()
    .messages({
      'any.required': 'userId обязателен'
    }),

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
    .valid('voice_call', 'chat', 'topup', 'chat_token')
    .required()
    .messages({
      'any.only': 'reason должен быть одним из: voice_call, chat, topup, chat_token',
      'any.required': 'reason обязателен'
    }),

  idempotencyKey: Joi.string()
    .required()
    .messages({
      'any.required': 'idempotencyKey обязателен'
    })
});

// Схема для POST /api/payments/create
const paymentCreateSchema = Joi.object({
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
      .required()
      .messages({
        'any.only': 'metadata.plan должен быть одним из: single_session, four_sessions, meditation_monthly',
        'any.required': 'metadata.plan обязателен'
      })
  })
  .required()
  .messages({
    'any.required': 'metadata обязателен'
  })
});

module.exports = {
  chatMessageSchema,
  audioTranscriptionSchema,
  audioSpeechSchema,
  walletDebitSchema,
  paymentCreateSchema
};
