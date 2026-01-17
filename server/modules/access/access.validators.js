const Joi = require('joi');

const userIdParamSchema = Joi.object({
  userId: Joi.alternatives()
    .try(
      Joi.string().uuid(),
      Joi.string().pattern(/^user_[a-z0-9_]+$/i)
    )
    .required()
    .messages({
      'alternatives.match': 'User ID must be UUID or user_* format',
      'any.required': 'User ID is required'
    })
});

module.exports = {
  userIdParamSchema
};
