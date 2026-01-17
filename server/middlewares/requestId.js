const { randomUUID } = require('crypto');
const logger = require('../logger');

/**
 * Middleware для генерации и установки requestId в каждый запрос
 * Добавляет requestId в req.requestId и в заголовок ответа X-Request-Id
 */
function requestIdMiddleware(req, res, next) {
  // Проверяем, есть ли requestId в заголовках
  const existingRequestId = req.headers['x-request-id'];

  // Если requestId уже есть, используем его, иначе генерируем новый
  const requestId = existingRequestId || randomUUID();

  // Добавляем requestId в объект запроса
  req.requestId = requestId;

  // Добавляем requestId в заголовок ответа
  res.setHeader('X-Request-Id', requestId);

  // Добавляем startTime для измерения длительности
  req.startTime = Date.now();

  next();
}

module.exports = requestIdMiddleware;
