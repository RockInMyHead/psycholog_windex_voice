const express = require('express');
const { validateBody, validateParams, validateQuery } = require('../../middlewares/validate');
const { sendSuccess, sendError } = require('../../middlewares/response-helper');
const voiceSessionsService = require('./voice-sessions.service');
const {
  createVoiceSessionSchema,
  endVoiceSessionParamsSchema,
  endVoiceSessionSchema,
  getVoiceSessionParamsSchema,
  getUserVoiceSessionsParamsSchema,
  getUserVoiceSessionsSchema,
  validateSessionTokenSchema
} = require('./voice-sessions.validators');

const router = express.Router();

/**
 * POST /api/voice-sessions
 * Создать новую voice-сессию
 */
router.post('/', validateBody(createVoiceSessionSchema), async (req, res) => {
  try {
    const { agentId, metadata } = req.body;

    const userId = req.user?.id; // или req.session.userId — как у вас устроена auth
    if (!userId) return sendError(res, new Error('User not authenticated'), 401);

    const session = await voiceSessionsService.createVoiceSession(userId, agentId, metadata);
    sendSuccess(res, session);
  } catch (error) {
    sendError(res, error);
  }
});

/**
 * GET /api/voice-sessions/active
 * Получить активные сессии текущего пользователя
 */
router.get('/active', async (req, res) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return sendError(res, new Error('User not authenticated'), 401);
    }

    const sessions = await voiceSessionsService.getActiveUserSessions(userId);
    sendSuccess(res, { sessions });
  } catch (error) {
    sendError(res, error);
  }
});

/**
 * POST /api/voice-sessions/validate-token
 * Проверить токен сессии
 */
router.post('/validate-token', validateBody(validateSessionTokenSchema), async (req, res) => {
  try {
    const { sessionId, token } = req.body;

    const isValid = await voiceSessionsService.validateSessionToken(sessionId, token);
    sendSuccess(res, { valid: isValid });
  } catch (error) {
    sendError(res, error);
  }
});

/**
 * GET /api/users/:userId/voice-sessions
 * Получить voice-сессии пользователя
 */
router.get('/users/:userId/voice-sessions', validateParams(getUserVoiceSessionsParamsSchema), validateQuery(getUserVoiceSessionsSchema), async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit, offset } = req.query;

    // TODO: Добавить проверку доступа (только свои сессии или админ)

    const sessions = await voiceSessionsService.getUserVoiceSessions(userId, limit, offset);
    sendSuccess(res, { sessions, total: sessions.length });
  } catch (error) {
    sendError(res, error);
  }
});

/**
 * POST /api/voice-sessions/:id/end
 * Завершить voice-сессию и получить summary
 */
router.post('/:id/end', validateParams(endVoiceSessionParamsSchema), validateBody(endVoiceSessionSchema), async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return sendError(res, new Error('User not authenticated'), 401);

    const sessionId = req.params.id;
    const { reason } = req.body || {};

    const result = await voiceSessionsService.endVoiceSession(userId, sessionId, reason || 'user_hangup');
    sendSuccess(res, result); // { sessionId, summary }
  } catch (error) {
    sendError(res, error);
  }
});

/**
 * GET /api/voice-sessions/:sessionId
 * Получить информацию о voice-сессии
 */
router.get('/:sessionId', validateParams(getVoiceSessionParamsSchema), async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await voiceSessionsService.getVoiceSession(sessionId);

    if (!session) {
      return sendError(res, new Error('Voice session not found'), 404);
    }

    sendSuccess(res, session);
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;