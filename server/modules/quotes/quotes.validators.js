const Joi = require('joi');

const quoteIdParamSchema = Joi.object({
  quoteId: Joi.alternatives()
    .try(
      Joi.string().uuid(),
      Joi.string().pattern(/^quote_[a-z0-9_]+$/i)
    )
    .required()
    .messages({
      'any.required': 'Quote ID is required',
      'alternatives.match': 'Quote ID must be UUID or quote_* format'
    })
});

const userIdParamSchema = Joi.object({
  userId: Joi.alternatives()
    .try(
      Joi.string().uuid(),
      Joi.string().pattern(/^user_[a-z0-9_]+$/i)
    )
    .required()
    .messages({
      'any.required': 'User ID is required',
      'alternatives.match': 'User ID must be UUID or user_* format'
    })
});

const listQuotesQuerySchema = Joi.object({
  category: Joi.string().optional(),
  limit: Joi.number().integer().min(1).max(100).default(50).optional(),
  offset: Joi.number().integer().min(0).default(0).optional()
});

module.exports = {
  quoteIdParamSchema,
  userIdParamSchema,
  listQuotesQuerySchema
};
