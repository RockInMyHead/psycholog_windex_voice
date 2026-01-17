const express = require('express');
const { validateBody, validateParams, validateQuery } = require('../../middlewares/validate');
const { sendSuccess, sendError } = require('../../middlewares/response-helper');
const audioCallsService = require('./audioCalls.service');
const {
  createAudioCallSchema,
  endAudioCallSchema,
  getUserAudioCallsSchema,
  endAudioCallParamsSchema,
  getUserAudioCallsParamsSchema
} = require('./audioCalls.validators');

const router = express.Router();

/**
 * POST /api/audio-calls
 * Создать новый аудио звонок
 */
router.post('/', validateBody(createAudioCallSchema), async (req, res) => {
  try {
    const { userId, notes } = req.body;
    const call = await audioCallsService.createAudioCall(userId, notes);
    sendSuccess(res, call);
  } catch (error) {
    sendError(res, error);
  }
});

/**
 * PUT /api/audio-calls/:callId/end
 * Завершить звонок
 */
router.put('/:callId/end', validateParams(endAudioCallParamsSchema), validateBody(endAudioCallSchema), async (req, res) => {
  try {
    const { callId } = req.params;
    const { duration, notes } = req.body;

    const call = await audioCallsService.endAudioCall(callId, duration, notes);
    sendSuccess(res, call);
  } catch (error) {
    sendError(res, error);
  }
});

/**
 * GET /api/users/:userId/audio-calls
 * Получить историю звонков пользователя
 */
router.get('/users/:userId/audio-calls', validateParams(getUserAudioCallsParamsSchema), validateQuery(getUserAudioCallsSchema), async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit, offset } = req.query;

    const calls = await audioCallsService.getUserAudioCalls(userId, limit, offset);
    sendSuccess(res, { calls, total: calls.length });
  } catch (error) {
    sendError(res, error);
  }
});

/**
 * GET /api/audio-calls/:callId
 * Получить информацию о звонке
 */
router.get('/:callId', async (req, res) => {
  try {
    const { callId } = req.params;
    const call = await audioCallsService.getAudioCallById(callId);

    if (!call) {
      return sendError(res, new Error('Audio call not found'), 404);
    }

    sendSuccess(res, call);
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
