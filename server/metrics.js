const promClient = require('prom-client');
const logger = require('./logger');

// Создаем регистр метрик
const register = new promClient.Registry();

// Добавляем метрики по умолчанию
promClient.collectDefaultMetrics({ register });

// HTTP метрики
const httpRequestsTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register]
});

const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route'],
  buckets: [0.1, 0.5, 1, 2, 5, 10], // секунды
  registers: [register]
});

const httpErrorsTotal = new promClient.Counter({
  name: 'http_errors_total',
  help: 'Total number of HTTP errors',
  labelNames: ['route', 'status', 'code'],
  registers: [register]
});

// AI метрики
const aiRequestDuration = new promClient.Histogram({
  name: 'ai_request_duration_seconds',
  help: 'Duration of AI requests',
  labelNames: ['type', 'model'],
  buckets: [0.5, 1, 2, 5, 10, 30], // секунды
  registers: [register]
});

const aiRequestsTotal = new promClient.Counter({
  name: 'ai_requests_total',
  help: 'Total number of AI requests',
  labelNames: ['type', 'model', 'status'],
  registers: [register]
});

const aiTokensTotal = new promClient.Counter({
  name: 'ai_tokens_total',
  help: 'Total number of tokens used by AI',
  labelNames: ['type', 'direction'], // direction: 'input' or 'output'
  registers: [register]
});

const aiErrorsTotal = new promClient.Counter({
  name: 'ai_errors_total',
  help: 'Total number of AI errors',
  labelNames: ['type', 'error_type'],
  registers: [register]
});

// Системные метрики
const dbConnectionsTotal = new promClient.Gauge({
  name: 'db_connections_total',
  help: 'Number of database connections',
  registers: [register]
});

const dbQueryDuration = new promClient.Histogram({
  name: 'db_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'table'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5],
  registers: [register]
});

// Бизнес метрики
const activeUsers = new promClient.Gauge({
  name: 'active_users_total',
  help: 'Number of active users',
  registers: [register]
});

const chatMessagesTotal = new promClient.Counter({
  name: 'chat_messages_total',
  help: 'Total number of chat messages',
  labelNames: ['type'], // 'user' or 'assistant'
  registers: [register]
});

const paymentsTotal = new promClient.Counter({
  name: 'payments_total',
  help: 'Total number of payments',
  labelNames: ['status'], // 'created', 'succeeded', 'failed'
  registers: [register]
});

// Middleware для сбора HTTP метрик
function metricsMiddleware(req, res, next) {
  const startTime = Date.now();

  // Определяем маршрут (убираем параметры)
  const route = req.route ? req.route.path : req.path;

  res.on('finish', () => {
    const duration = (Date.now() - startTime) / 1000; // в секундах
    const status = res.statusCode.toString();

    // HTTP метрики
    httpRequestsTotal.inc({ method: req.method, route, status });
    httpRequestDuration.observe({ method: req.method, route }, duration);

    // Ошибки
    if (res.statusCode >= 400) {
      httpErrorsTotal.inc({ route, status, code: res.statusCode.toString() });
    }
  });

  next();
}

// Функции для обновления метрик
const metrics = {
  // HTTP метрики обновляются автоматически через middleware

  // AI метрики
  recordAiRequest: (type, model, duration, status = 'success', tokensIn = null, tokensOut = null) => {
    aiRequestsTotal.inc({ type, model, status });
    aiRequestDuration.observe({ type, model }, duration / 1000); // в секундах

    if (tokensIn) {
      aiTokensTotal.inc({ type, direction: 'input' }, tokensIn);
    }
    if (tokensOut) {
      aiTokensTotal.inc({ type, direction: 'output' }, tokensOut);
    }
  },

  recordAiError: (type, errorType) => {
    aiErrorsTotal.inc({ type, error_type: errorType });
  },

  // DB метрики
  recordDbQuery: (operation, table, duration) => {
    dbQueryDuration.observe({ operation, table }, duration / 1000);
  },

  updateDbConnections: (count) => {
    dbConnectionsTotal.set(count);
  },

  // Бизнес метрики
  incrementChatMessages: (type) => {
    chatMessagesTotal.inc({ type });
  },

  recordPayment: (status) => {
    paymentsTotal.inc({ status });
  },

  updateActiveUsers: (count) => {
    activeUsers.set(count);
  },

  // Получить метрики в формате Prometheus
  getMetrics: () => {
    return register.metrics();
  },

  // Middleware
  middleware: metricsMiddleware,

  // Регистр для дополнительных метрик
  register
};

module.exports = metrics;
