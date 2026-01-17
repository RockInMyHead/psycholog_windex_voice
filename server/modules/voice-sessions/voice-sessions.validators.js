const Joi = require('joi');

// Валидация создания voice-сессии
const createVoiceSessionSchema = Joi.object({
  agentId: Joi.string()
    .valid('psychologist', 'lawyer', 'consultant', 'chef')
    .required()
    .messages({
      'any.only': 'agentId must be one of: psychologist, lawyer, consultant, chef',
      'any.required': 'agentId is required'
    }),

  metadata: Joi.object().optional().default({})
});

// Параметры для завершения сессии
const endVoiceSessionParamsSchema = Joi.object({
  sessionId: Joi.string().uuid().required()
});

// Тело запроса для завершения сессии
const endVoiceSessionSchema = Joi.object({
  reason: Joi.string().optional().default('user_hangup'),
  metadata: Joi.object().optional().default({})
});

// Параметры для получения сессии
const getVoiceSessionParamsSchema = Joi.object({
  sessionId: Joi.string().uuid().required()
});

// Параметры для получения сессий пользователя
const getUserVoiceSessionsParamsSchema = Joi.object({
  userId: Joi.string().required()
});

// Query параметры для пагинации
const getUserVoiceSessionsSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(20),
  offset: Joi.number().integer().min(0).default(0)
});

// Валидация токена сессии
const validateSessionTokenSchema = Joi.object({
  sessionId: Joi.string().uuid().required(),
  token: Joi.string().required()
});

module.exports = {
  createVoiceSessionSchema,
  endVoiceSessionParamsSchema,
  endVoiceSessionSchema,
  getVoiceSessionParamsSchema,
  getUserVoiceSessionsParamsSchema,
  getUserVoiceSessionsSchema,
  validateSessionTokenSchema
};