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

// Создание нового звонка
const createAudioCallSchema = Joi.object({
  userId: userIdSchema,
  notes: Joi.string().max(500).optional()
});

// Завершение звонка
const endAudioCallSchema = Joi.object({
  callId: Joi.string().required(),
  duration: Joi.number().integer().min(0).required(),
  notes: Joi.string().max(500).optional()
});

// Получение звонков пользователя
const getUserAudioCallsSchema = Joi.object({
  userId: userIdSchema,
  limit: Joi.number().integer().min(1).max(50).default(20),
  offset: Joi.number().integer().min(0).default(0)
});

// Параметры пути для завершения звонка
const endAudioCallParamsSchema = Joi.object({
  callId: Joi.string().required()
});

// Параметры пути для получения звонков пользователя
const getUserAudioCallsParamsSchema = Joi.object({
  userId: userIdSchema
});

module.exports = {
  createAudioCallSchema,
  endAudioCallSchema,
  getUserAudioCallsSchema,
  endAudioCallParamsSchema,
  getUserAudioCallsParamsSchema
};
