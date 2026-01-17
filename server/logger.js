const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const path = require('path');

// Создаем Winston logger с JSON форматом
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'windexs-psycholog' },
  transports: [
    // Консоль для разработки
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),

    // Ротируемые файлы для production
    new DailyRotateFile({
      filename: path.join(__dirname, '..', 'logs', 'app-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '14d',
      format: winston.format.json()
    }),

    // Отдельный файл для ошибок
    new DailyRotateFile({
      filename: path.join(__dirname, '..', 'logs', 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: '20m',
      maxFiles: '30d',
      format: winston.format.json()
    })
  ]
});

// Функция для создания структурированного лог-объекта
function createLogEntry(level, module, message, req = null, extra = {}) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
    module,
      message,
    ...extra
  };

  // Добавляем информацию о запросе, если есть
  if (req) {
    logEntry.requestId = req.requestId;
    logEntry.userId = req.user?.id || req.body?.userId || req.params?.userId;
    logEntry.method = req.method;
    logEntry.url = req.originalUrl || req.url;
    logEntry.ip = req.ip || req.connection?.remoteAddress;
    logEntry.userAgent = req.get('User-Agent');
  }

  return logEntry;
}

// Основные функции логирования
logger.structuredLog = (level, module, message, req = null, extra = {}) => {
  const logEntry = createLogEntry(level, module, message, req, extra);
  logger.log(level, logEntry);
};

// HTTP request logging middleware
logger.httpLogger = (req, res, next) => {
  const startTime = Date.now();

  // Логируем входящий запрос
  logger.structuredLog('info', 'http', 'Request received', req, {
    body: req.method === 'POST' ? sanitizeBody(req.body) : undefined,
    query: req.query,
    params: req.params
  });

  // Перехватываем завершение ответа
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const level = res.statusCode >= 400 ? 'warn' : 'info';

    logger.structuredLog(level, 'http', 'Request completed', req, {
      status: res.statusCode,
      durationMs: duration,
      contentLength: res.get('Content-Length')
    });
  });

  next();
};

// Специализированные функции для разных модулей
logger.chat = {
  message: (req, sessionId, content, role) => {
    logger.structuredLog('info', 'chat', 'Chat message', req, {
      sessionId,
      contentLength: content.length,
      role,
      action: 'message_sent'
    });
  },

  aiResponse: (req, sessionId, response, duration) => {
    logger.structuredLog('info', 'chat', 'AI response generated', req, {
      sessionId,
      responseLength: response.length,
      durationMs: duration,
      action: 'ai_response'
    });
  },

  error: (req, error, sessionId = null) => {
    logger.structuredLog('error', 'chat', 'Chat error', req, {
      sessionId,
      error: error.message,
      stack: error.stack
    });
  }
};

logger.ai = {
  request: (req, type, model, tokensIn = null, tokensOut = null) => {
    logger.structuredLog('info', 'ai', 'AI request', req, {
      type, // chat, stt, tts
      model,
      tokensIn,
      tokensOut,
      action: 'ai_request'
    });
  },

  error: (req, type, error, model = null) => {
    logger.structuredLog('error', 'ai', 'AI error', req, {
      type,
      model,
      error: error.message,
      action: 'ai_error'
    });
  },

  duration: (req, type, durationMs, model) => {
    logger.structuredLog('info', 'ai', 'AI duration', req, {
      type,
      model,
      durationMs,
      action: 'ai_duration'
    });
  }
};

logger.payments = {
  created: (req, paymentId, amount, plan) => {
    logger.structuredLog('info', 'payments', 'Payment created', req, {
      paymentId,
      amount,
      plan,
      action: 'payment_created'
    });
  },

  webhook: (req, eventId, paymentId, status) => {
    logger.structuredLog('info', 'payments', 'Webhook processed', req, {
      eventId,
      paymentId,
      status,
      action: 'webhook_processed'
    });
  },

  credited: (req, paymentId, amount) => {
    logger.structuredLog('info', 'payments', 'Payment credited', req, {
      paymentId,
      amount,
      action: 'payment_credited'
    });
  }
};

logger.wallet = {
  credit: (req, userId, amount, reason) => {
    logger.structuredLog('info', 'wallet', 'Wallet credited', req, {
      userId,
      amount,
      reason,
      action: 'wallet_credit'
    });
  },

  debit: (req, userId, amount, reason) => {
    logger.structuredLog('info', 'wallet', 'Wallet debited', req, {
      userId,
      amount,
      reason,
      action: 'wallet_debit'
    });
  }
};

// Утилита для очистки чувствительных данных из body
function sanitizeBody(body) {
  if (!body || typeof body !== 'object') return body;

  const sanitized = { ...body };

  // Удаляем чувствительные поля
  const sensitiveFields = ['password', 'token', 'secret', 'key', 'authorization'];
  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });

  // Ограничиваем размер больших полей
  Object.keys(sanitized).forEach(key => {
    if (typeof sanitized[key] === 'string' && sanitized[key].length > 1000) {
      sanitized[key] = sanitized[key].substring(0, 1000) + '...[TRUNCATED]';
    }
  });

  return sanitized;
}

logger.server = {
  started: (port, protocol) => {
    logger.structuredLog('info', 'server', `Server started on port ${port} (${protocol})`, null, {
      port,
      protocol,
      action: 'server_started'
    });
  },

  stopped: (reason = null) => {
    logger.structuredLog('info', 'server', 'Server stopped', null, {
      reason,
      action: 'server_stopped'
    });
  }
};

module.exports = logger;
