/**
 * Хелпер для стандартизированного успешного ответа API
 * @param {Object} res - Express response object
 * @param {any} data - Данные для ответа
 * @param {number} status - HTTP статус (по умолчанию 200)
 */
function sendSuccess(res, data, status = 200) {
  const requestId = res.req.requestId;
  res.status(status).json({
    ok: true,
    data,
    requestId
  });
}

/**
 * Хелпер для стандартизированного ответа с ошибкой API
 * @param {Object} res - Express response object
 * @param {Error} error - Объект ошибки
 * @param {number} status - HTTP статус (по умолчанию 500)
 */
function sendError(res, error, status = 500) {
  const requestId = res.req.requestId;
  const code = error.code || 'INTERNAL_ERROR';
  const message = error.message || 'Внутренняя ошибка сервера';
  
  res.status(status).json({
    ok: false,
    error: {
      code,
      message,
      details: process.env.NODE_ENV === 'development' ? error.details : undefined
    },
    requestId
  });
}

module.exports = {
  sendSuccess,
  sendError
};
