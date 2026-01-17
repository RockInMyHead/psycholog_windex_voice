const express = require('express');
const { validateParams } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const statsService = require('./stats.service');
const { userIdParamSchema } = require('./stats.validators');

const router = express.Router();

/**
 * GET /api/users/:userId/stats - Get user statistics
 */
router.get('/users/:userId/stats', validateParams(userIdParamSchema), async (req, res) => {
  const { userId } = req.params;

  const stats = await statsService.getUserStats(userId);

  sendSuccess(res, stats);
});

module.exports = router;
