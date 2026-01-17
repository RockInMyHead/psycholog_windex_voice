const Joi = require('joi');

const userIdSchema = Joi.alternatives()
  .try(
    Joi.string().uuid(),
    Joi.string().pattern(/^user_[a-z0-9_]+$/i)
  )
  .required()
  .messages({
    'alternatives.match': 'userId должен быть валидным UUID или user_* идентификатором',
    'any.required': 'userId обязателен'
  });

// Схема для POST /api/chat/sessions
const createSessionSchema = Joi.object({
  userId: userIdSchema,

  title: Joi.string()
    .max(100)
    .optional()
    .allow(null)
    .messages({
      'string.max': 'title не может превышать 100 символов'
    })
});

// Схема для POST /api/chat/messages
const sendMessageSchema = Joi.object({
  sessionId: Joi.string()
    .required()
    .messages({
      'any.required': 'sessionId обязателен'
    }),

  userId: userIdSchema,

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
      'any.only': 'role должен быть user или assistant',
      'any.required': 'role обязателен'
    })
});

// Схема для GET /api/chat/sessions/:id/messages
const getMessagesSchema = Joi.object({
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(50)
    .messages({
      'number.min': 'limit должен быть не меньше 1',
      'number.max': 'limit не может превышать 100'
    })
});

// Схема для GET /api/users/:userId/chat-sessions
const getUserSessionsSchema = Joi.object({
  limit: Joi.number()
    .integer()
    .min(1)
    .max(50)
    .default(20)
    .messages({
      'number.min': 'limit должен быть не меньше 1',
      'number.max': 'limit не может превышать 50'
    }),

  offset: Joi.number()
    .integer()
    .min(0)
    .default(0)
    .messages({
      'number.min': 'offset должен быть не меньше 0'
    })
});

module.exports = {
  createSessionSchema,
  sendMessageSchema,
  getMessagesSchema,
  getUserSessionsSchema
};
