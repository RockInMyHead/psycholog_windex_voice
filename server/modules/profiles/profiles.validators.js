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

const updateProfileSchema = Joi.object({
  personalityTraits: Joi.string().allow(null).optional(),
  communicationStyle: Joi.string().allow(null).optional(),
  currentConcerns: Joi.string().allow(null).optional(),
  stressTriggers: Joi.string().allow(null).optional()
}).min(1).messages({
  'object.min': 'At least one field must be provided for update'
});

const emotionalStateSchema = Joi.object({
  emotionalState: Joi.string().valid('calm', 'anxious', 'stressed', 'happy', 'neutral', 'excited', 'sad', 'angry').required()
    .messages({
      'any.only': 'Emotional state must be one of: calm, anxious, stressed, happy, neutral, excited, sad, angry',
      'any.required': 'Emotional state is required'
    })
});

module.exports = {
  userIdParamSchema,
  updateProfileSchema,
  emotionalStateSchema
};
