const logger = require('../logger');

/**
 * Единый обработчик ошибок для всех API endpoints
 * Возвращает стандартизированный формат ошибок
 */
function errorHandler(err, req, res, next) {
  const requestId = req.requestId;

  // Определяем, является ли ошибка "нашей" (управляемой)
  const isAppError = err.isAppError;

  // Определяем статус код
  const status = isAppError ? err.status : 500;

  // Определяем код ошибки
  const code = isAppError ? err.code : 'INTERNAL_ERROR';

  // Определяем сообщение ошибки
  const message = isAppError ? err.message : 'Внутренняя ошибка сервера';

  // Определяем детали ошибки (только для наших ошибок в dev режиме)
  const details = isAppError ? err.details : undefined;

  // Структурированное логирование ошибки
  logger.structuredLog('error', 'error-handler', 'API error occurred', req, {
    errorCode: code,
    errorMessage: message,
    statusCode: status,
    details: details, // Добавляем детали в логи
    stack: err.stack,
    isAppError,
    userId: req.user?.id,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  // Возвращаем стандартизированный ответ
  res.status(status).json({
    ok: false,
    error: {
      code,
      message,
      details: process.env.NODE_ENV === 'development' ? details : undefined
    },
    requestId
  });
}

module.exports = errorHandler;
