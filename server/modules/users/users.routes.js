const express = require('express');
const { validateBody, validateParams, validateQuery } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const { ErrorCodes } = require('../../utils/errors');
const asyncHandler = require('../../utils/async-handler');
const userService = require('./users.service');
const quotesService = require('../quotes/quotes.service');
const { createUserSchema, updateUserSchema, userIdParamSchema } = require('./users.validators');
const { listQuotesQuerySchema } = require('../quotes/quotes.validators');

const router = express.Router();

/**
 * GET /api/users/:userId/quotes/views - Get user's quote views
 */
router.get('/:id/quotes/views', validateParams(userIdParamSchema), validateQuery(listQuotesQuerySchema), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const limit = req.query.limit || 20;

  const views = await quotesService.getUserQuoteViews(id, limit);
  sendSuccess(res, views);
}));

/**
 * GET /api/users/:userId/quotes/liked - Get user's liked quotes
 */
router.get('/:id/quotes/liked', validateParams(userIdParamSchema), validateQuery(listQuotesQuerySchema), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const limit = req.query.limit || 50;

  const quotes = await quotesService.getUserLikedQuotes(id, limit);
  sendSuccess(res, quotes);
}));

/**
 * GET /api/users/:userId/quotes/stats - Get user's quote stats
 */
router.get('/:id/quotes/stats', validateParams(userIdParamSchema), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const stats = await quotesService.getUserQuoteStats(id);
  sendSuccess(res, stats);
}));

/**
 * GET /api/users/by-email - Get user by email
 */
router.get('/by-email', asyncHandler(async (req, res) => {
  const email = req.query.email;

  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Email is required' });
  }

  const user = await userService.getUserByEmail(email);
  sendSuccess(res, user);
}));

/**
 * POST /api/users - Create new user
 */
router.post('/', validateBody(createUserSchema), asyncHandler(async (req, res) => {
  const { email, name, password } = req.body;

  const user = password
    ? await userService.createUser(email, name, password)
    : await userService.getOrCreateUser(email, name);

  sendSuccess(res, user, password ? 201 : 200);
}));

/**
 * GET /api/users/:id - Get user by ID
 */
router.get('/:id', validateParams(userIdParamSchema), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await userService.getUserById(id);

  sendSuccess(res, user);
}));

/**
 * PUT /api/users/:id - Update user
 */
router.put('/:id', validateParams(userIdParamSchema), validateBody(updateUserSchema), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const user = await userService.updateUser(id, updates);

  sendSuccess(res, user);
}));

module.exports = router;
