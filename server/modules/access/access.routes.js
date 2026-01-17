const express = require('express');
const { validateParams } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const accessService = require('./access.service');
const { userIdParamSchema } = require('./access.validators');

const router = express.Router();

/**
 * GET /api/users/:userId/audio-access - Check audio access
 */
router.get('/users/:userId/audio-access', validateParams(userIdParamSchema), async (req, res) => {
  const { userId } = req.params;

  const access = await accessService.checkAudioAccess(userId);

  sendSuccess(res, access);
});

/**
 * GET /api/users/:userId/chat-access - Check chat access
 */
router.get('/users/:userId/chat-access', validateParams(userIdParamSchema), async (req, res) => {
  const { userId } = req.params;

  const access = await accessService.checkChatAccess(userId);

  sendSuccess(res, access);
});

/**
 * GET /api/users/:userId/meditation-access - Check meditation access
 */
router.get('/users/:userId/meditation-access', validateParams(userIdParamSchema), async (req, res) => {
  const { userId } = req.params;

  const access = await accessService.checkMeditationAccess(userId);

  sendSuccess(res, access);
});

module.exports = router;
