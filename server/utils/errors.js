/**
 * Custom Application Error class for standardized error handling
 */
class AppError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.isAppError = true;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Predefined error constructors for common scenarios
 */
const ErrorCodes = {
  // Validation errors
  VALIDATION_ERROR: (details) => new AppError(400, 'VALIDATION_ERROR', 'Некорректные входные данные', details),

  // Authentication errors
  UNAUTHORIZED: () => new AppError(401, 'UNAUTHORIZED', 'Требуется авторизация'),
  FORBIDDEN: () => new AppError(403, 'FORBIDDEN', 'Доступ запрещен'),

  // Resource errors
  NOT_FOUND: (resource = 'Ресурс') => new AppError(404, 'NOT_FOUND', `${resource} не найден`),
  WALLET_NOT_FOUND: () => new AppError(404, 'WALLET_NOT_FOUND', 'Кошелёк не найден'),
  USER_NOT_FOUND: () => new AppError(404, 'USER_NOT_FOUND', 'Пользователь не найден'),
  USER_EMAIL_EXISTS: () => new AppError(409, 'USER_EMAIL_EXISTS', 'Пользователь с таким email уже существует'),
  CHAT_SESSION_NOT_FOUND: (sessionId) => new AppError(404, 'CHAT_SESSION_NOT_FOUND', `Сессия чата не найдена: ${sessionId}`),
  CHAT_SESSION_ALREADY_ENDED: (sessionId) => new AppError(409, 'CHAT_SESSION_ALREADY_ENDED', `Сессия чата уже завершена: ${sessionId}`),
  INVALID_MESSAGE_CONTENT: () => new AppError(400, 'INVALID_MESSAGE_CONTENT', 'Некорректное содержимое сообщения'),
  MESSAGE_TOO_LONG: (maxLength) => new AppError(400, 'MESSAGE_TOO_LONG', `Сообщение слишком длинное (макс. ${maxLength} символов)`),
  INVALID_MESSAGE_ROLE: (role) => new AppError(400, 'INVALID_MESSAGE_ROLE', `Некорректная роль сообщения: ${role}`),
  LLM_SERVICE_ERROR: (details) => new AppError(502, 'LLM_SERVICE_ERROR', 'Ошибка сервиса ИИ', details),

  // Business logic errors
  INSUFFICIENT_FUNDS: () => new AppError(409, 'INSUFFICIENT_FUNDS', 'Недостаточно средств'),
  PAYMENT_ALREADY_PROCESSED: () => new AppError(409, 'PAYMENT_ALREADY_PROCESSED', 'Платеж уже обработан'),
  IDEMPOTENCY_VIOLATION: () => new AppError(409, 'IDEMPOTENCY_VIOLATION', 'Операция уже выполнена'),

  // External service errors
  PAYMENT_PROVIDER_ERROR: (details) => new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'Ошибка платежного провайдера', details),

  // Internal errors
  INTERNAL_ERROR: () => new AppError(500, 'INTERNAL_ERROR', 'Внутренняя ошибка сервера')
};

module.exports = {
  AppError,
  ErrorCodes
};
