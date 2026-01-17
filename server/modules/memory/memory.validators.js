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

// Схема для POST /api/memory/:userId/:type/append
const appendMemorySchema = Joi.object({
  content: Joi.string()
    .min(1)
    .max(5000) // Ограничиваем размер одного append
    .required()
    .messages({
      'string.min': 'content не может быть пустым',
      'string.max': 'content не может превышать 5000 символов',
      'any.required': 'content обязателен'
    })
});

// Схема для параметров URL
const memoryParamsSchema = Joi.object({
  userId: userIdSchema,

  type: Joi.string()
    .valid('chat', 'voice', 'other')
    .required()
    .messages({
      'any.only': 'type должен быть одним из: chat, voice, other',
      'any.required': 'type обязателен'
    })
});

module.exports = {
  appendMemorySchema,
  memoryParamsSchema
};
