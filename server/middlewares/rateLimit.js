const rateLimit = require('express-rate-limit');

// General API rate limit (soft limit)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'development' ? 10000 : 300, // Much higher limit in development
  message: {
    error: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks and ALL requests in development
    const isHealthCheck = req.path === '/health' || req.path === '/ready';
    const isDevelopment = process.env.NODE_ENV === 'development';

    // Debug logging
    if (process.env.NODE_ENV === 'development') {
      console.log(`[RateLimit] Request to ${req.path} from ${req.ip}, NODE_ENV: ${process.env.NODE_ENV}, skip: ${isHealthCheck || isDevelopment}`);
    }

    return isHealthCheck || isDevelopment;
  }
});

// Strict rate limit for AI operations (expensive)
const aiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 AI requests per minute per IP
  message: {
    error: 'AI request rate limit exceeded. Please wait before making another request.',
    code: 'AI_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Strict rate limit for payments (sensitive)
const paymentLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5, // 5 payment operations per minute per IP
  message: {
    error: 'Payment rate limit exceeded. Please try again later.',
    code: 'PAYMENT_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Auth rate limit (prevent brute force)
const authLimiter = process.env.NODE_ENV === 'development' ? (req, res, next) => next() : rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 auth attempts per window
  message: {
    error: 'Too many authentication attempts, please try again later.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true // Don't count successful auth attempts
});

// File upload rate limit
const uploadLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5, // 5 uploads per minute
  message: {
    error: 'File upload rate limit exceeded.',
    code: 'UPLOAD_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = {
  generalLimiter,
  aiLimiter,
  paymentLimiter,
  authLimiter,
  uploadLimiter
};
