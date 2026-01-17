const Joi = require('joi');

const userIdParamSchema = Joi.object({
  userId: Joi.string().uuid().required()
    .messages({
      'string.uuid': 'User ID must be a valid UUID',
      'any.required': 'User ID is required'
    })
});

const createMeditationSchema = Joi.object({
  meditationTitle: Joi.string().min(1).max(200).required(),
  duration: Joi.number().integer().min(1).max(3600).required(), // 1 second to 1 hour
  rating: Joi.number().integer().min(1).max(5).optional(),
  notes: Joi.string().max(1000).optional()
});

const listMeditationsQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(20).optional(),
  offset: Joi.number().integer().min(0).default(0).optional()
});

module.exports = {
  userIdParamSchema,
  createMeditationSchema,
  listMeditationsQuerySchema
};
