const express = require('express');
const { validateParams, validateBody } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const profilesService = require('./profiles.service');
const { userIdParamSchema, updateProfileSchema, emotionalStateSchema } = require('./profiles.validators');

const router = express.Router();

/**
 * GET /api/user-profiles/:userId - Get user profile
 */
router.get('/:userId', validateParams(userIdParamSchema), async (req, res) => {
  const { userId } = req.params;

  const profile = await profilesService.getUserProfile(userId);

  sendSuccess(res, profile);
});

/**
 * PUT /api/user-profiles/:userId - Update user profile
 */
router.put('/:userId', validateParams(userIdParamSchema), validateBody(updateProfileSchema), async (req, res) => {
  const { userId } = req.params;
  const updates = req.body;

  const profile = await profilesService.updateUserProfile(userId, updates);

  sendSuccess(res, profile);
});

/**
 * POST /api/user-profiles/:userId/increment-session - Increment session count
 */
router.post('/:userId/increment-session', validateParams(userIdParamSchema), async (req, res) => {
  const { userId } = req.params;

  const profile = await profilesService.incrementSessionCount(userId);

  sendSuccess(res, profile);
});

/**
 * PUT /api/user-profiles/:userId/emotional-state - Update emotional state
 */
router.put('/:userId/emotional-state', validateParams(userIdParamSchema), validateBody(emotionalStateSchema), async (req, res) => {
  const { userId } = req.params;
  const { emotionalState } = req.body;

  const profile = await profilesService.updateEmotionalState(userId, emotionalState);

  sendSuccess(res, profile);
});

module.exports = router;
