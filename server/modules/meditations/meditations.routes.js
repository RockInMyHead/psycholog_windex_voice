const express = require('express');
const { validateParams, validateBody, validateQuery } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const { ErrorCodes } = require('../../utils/errors');
const asyncHandler = require('../../utils/async-handler');
const meditationsService = require('./meditations.service');
const { userIdParamSchema, createMeditationSchema, listMeditationsQuerySchema } = require('./meditations.validators');

const router = express.Router();

/**
 * POST /api/meditations - Create meditation session
 */
router.post('/', validateBody(createMeditationSchema), asyncHandler(async (req, res) => {
  const userId = req.user?.id; // From auth middleware
  if (!userId) {
    throw ErrorCodes.UNAUTHORIZED();
  }

  const session = await meditationsService.createMeditationSession(userId, req.body);

  sendSuccess(res, session, 201);
}));

/**
 * GET /api/users/:userId/meditations - Get user meditation sessions
 */
router.get('/users/:userId/meditations', validateParams(userIdParamSchema), validateQuery(listMeditationsQuerySchema), asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { limit = 20, offset = 0 } = req.query;

  const sessions = await meditationsService.getUserMeditations(userId, limit, offset);

  sendSuccess(res, { sessions, limit, offset });
}));

/**
 * GET /api/users/:userId/meditations/stats - Get user meditation statistics
 */
router.get('/users/:userId/meditations/stats', validateParams(userIdParamSchema), asyncHandler(async (req, res) => {
  const { userId } = req.params;

  const stats = await meditationsService.getMeditationStats(userId);

  sendSuccess(res, stats);
}));

module.exports = router;
