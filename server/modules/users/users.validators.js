const Joi = require('joi');

const createUserSchema = Joi.object({
  email: Joi.string().email().required()
    .messages({
      'string.email': 'Email must be valid',
      'any.required': 'Email is required'
    }),
  name: Joi.string().min(1).max(100).required()
    .messages({
      'string.min': 'Name must be at least 1 character',
      'string.max': 'Name must be less than 100 characters',
      'any.required': 'Name is required'
    }),
  password: Joi.string().min(6).max(128).optional()
    .messages({
      'string.min': 'Password must be at least 6 characters',
      'string.max': 'Password must be less than 128 characters'
    })
});

const updateUserSchema = Joi.object({
  name: Joi.string().min(1).max(100).optional(),
  avatar: Joi.string().uri().optional(),
  email: Joi.string().email().optional()
}).min(1).messages({
  'object.min': 'At least one field must be provided for update'
});

const userIdParamSchema = Joi.object({
  id: Joi.alternatives()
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

module.exports = {
  createUserSchema,
  updateUserSchema,
  userIdParamSchema
};
