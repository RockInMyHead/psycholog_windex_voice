/**
 * Обертка для асинхронных обработчиков экспресс-маршрутов
 * Позволяет автоматически ловить ошибки и передавать их в next(error)
 * @param {Function} fn - Асинхронная функция обработчика
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;

