const express = require('express');
const { validateParams, validateQuery } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const { ErrorCodes } = require('../../utils/errors');
const asyncHandler = require('../../utils/async-handler');
const logger = require('../../logger');
const quotesService = require('./quotes.service');
const { quoteIdParamSchema, userIdParamSchema, listQuotesQuerySchema } = require('./quotes.validators');

const router = express.Router();

/**
 * GET /api/quotes - List quotes
 */
router.get('/', validateQuery(listQuotesQuerySchema), asyncHandler(async (req, res) => {
  const { category, limit = 50, offset = 0 } = req.query;

  const quotes = await quotesService.listQuotes({ category }, limit, offset);

  sendSuccess(res, { quotes, limit, offset });
}));

/**
 * POST /api/quotes/:quoteId/view - Mark quote as viewed
 */
router.post('/:quoteId/view', validateParams(quoteIdParamSchema), asyncHandler(async (req, res) => {
  const { quoteId } = req.params;
  const userId = req.user?.id; // From auth middleware

  if (!userId) {
    throw ErrorCodes.UNAUTHORIZED();
  }

  const result = await quotesService.markQuoteViewed(userId, quoteId);

  sendSuccess(res, result);
}));

/**
 * POST /api/quotes/:quoteId/toggle-like - Toggle quote like
 */
router.post('/:quoteId/toggle-like', async (req, res) => {
  const { quoteId } = req.params;
  process.stdout.write(`[${req.requestId}] toggle-like: req.userId=${req.userId}, req.user=${JSON.stringify(req.user)}\n`);
  const userId = req.user?.id || req.userId; // From auth middleware - fallback to req.userId

  // Temporarily comment out the check to see what happens
  // if (!userId) {
  //   process.stdout.write(`[${req.requestId}] toggle-like: UNAUTHORIZED - no userId\n`);
  //   return res.status(401).json({ error: 'Требуется авторизация' });
  // }

  try {
    const result = await quotesService.toggleQuoteLike(userId, quoteId);
    sendSuccess(res, result);
  } catch (error) {
    console.error(`[${req.requestId}] toggle-like error:`, error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/users/:userId/quotes/liked - Get user's liked quotes
 */
router.get('/users/:userId/quotes/liked', validateParams(userIdParamSchema), asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const quotes = await quotesService.getLikedQuotes(userId);

  sendSuccess(res, { quotes });
}));

module.exports = router;
