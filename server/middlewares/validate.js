const Joi = require('joi');
const logger = require('../logger');

/**
 * Middleware для валидации тела запроса с помощью Joi схем
 * @param {Joi.ObjectSchema} schema - Joi схема валидации
 * @param {string} property - Свойство для валидации ('body', 'params', 'query')
 */
function validateBody(schema, property = 'body') {
  return (req, res, next) => {
    const data = req[property];

    const { error, value } = schema.validate(data, {
      abortEarly: false, // Не останавливаться на первой ошибке
      stripUnknown: true, // Удалять неизвестные поля
      allowUnknown: false // Не позволять неизвестные поля
    });

    if (error) {
      logger.structuredLog('error', 'validation', `Validation failed for ${property}`, req, {
        property,
        errors: error.details.map(d => ({ path: d.path.join('.'), message: d.message })),
        receivedData: data
      });
      
      // Создаем управляемую ошибку для errorHandler
      const validationError = {
        isAppError: true,
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Некорректные входные данные',
        details: error.details.map(detail => ({
          path: detail.path.join('.'),
          message: detail.message
        }))
      };

      return next(validationError);
    }

    // Заменяем оригинальные данные на валидированные
    req[property] = value;
    next();
  };
}

/**
 * Middleware для валидации параметров пути
 * @param {Joi.ObjectSchema} schema - Joi схема валидации
 */
function validateParams(schema) {
  return validateBody(schema, 'params');
}

/**
 * Middleware для валидации query параметров
 * @param {Joi.ObjectSchema} schema - Joi схема валидации
 */
function validateQuery(schema) {
  return validateBody(schema, 'query');
}

module.exports = {
  validateBody,
  validateParams,
  validateQuery
};
