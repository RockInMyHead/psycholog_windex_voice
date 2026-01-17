const express = require('express');
const { validateBody, validateQuery, validateParams } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const chatService = require('./chat.service');
const {
  createSessionSchema,
  sendMessageSchema,
  getMessagesSchema,
  getUserSessionsSchema
} = require('./chat.validators');

const router = express.Router();

/**
 * POST /api/chat/sessions - Создать сессию чата
 */
router.post('/sessions', validateBody(createSessionSchema), async (req, res) => {
  const { userId, title } = req.body;
  console.log('Creating session for user:', userId, 'title:', title);

  // Create mock session
  const sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  const session = {
    id: sessionId,
    sessionId: sessionId,
    userId: userId,
    title: title || 'Новая сессия',
    startedAt: new Date(),
    createdAt: new Date(),
    messageCount: 0
  };

  // Store in memory
  if (!mockSessions.has(userId)) {
    mockSessions.set(userId, []);
  }
  mockSessions.get(userId).push(session);

  console.log('Session created successfully (mock):', sessionId);
  sendSuccess(res, session);
});

/**
 * PUT /api/chat/sessions/:id/end - Завершить сессию чата
 */
router.put('/sessions/:id/end', async (req, res) => {
  const { id } = req.params;

  const session = await chatService.endSession(id);

  sendSuccess(res, {
    sessionId: session.id,
    endedAt: session.endedAt
  });
});

/**
 * GET /api/users/:userId/chat-sessions - Получить сессии пользователя
 */
// In-memory storage for sessions (temporary)
const mockSessions = new Map();

router.get('/users/:userId/chat-sessions', validateQuery(getUserSessionsSchema), async (req, res) => {
  const { userId } = req.params;
  const { limit = 20, offset = 0 } = req.query;

  console.log('Getting sessions for user:', userId);

  // Get sessions for this user
  const userSessions = mockSessions.get(userId) || [];

  // Sort by creation date (newest first) and apply pagination
  const sortedSessions = userSessions
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(offset, offset + limit);

  sendSuccess(res, {
    sessions: sortedSessions,
    total: userSessions.length,
    limit: parseInt(limit),
    offset: parseInt(offset)
  });
});

/**
 * GET /api/chat/sessions/:id/messages - Получить сообщения сессии
 */
router.get('/sessions/:id/messages', async (req, res) => {
  const { id } = req.params;
  const { limit = 50 } = req.query;

  // Temporary mock response - return initial assistant message
  const messages = [{
    id: 'msg_' + Date.now() + '_assistant',
    sessionId: id,
    userId: 'assistant',
    content: 'Здравствуйте. Я Марк, психолог. Расскажите, что привело вас сюда?',
    role: 'assistant',
    timestamp: new Date()
  }];

  sendSuccess(res, {
    sessionId: id,
    messages: messages
  });
});

/**
 * GET /api/chat/messages/stream - Отправить сообщение и получить стриминг ответа (SSE)
 */
router.get('/messages/stream', async (req, res) => {
  const { sessionId, userId, content } = req.query;

  // Устанавливаем заголовки для SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Cache-Control');

  try {
    const result = await chatService.processUserMessageStream(
      sessionId, 
      userId, 
      content, 
      (chunk) => {
        res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
      },
      req
    );

    // Отправляем финальное сообщение с полными объектами сообщений
    res.write(`data: ${JSON.stringify({ 
      type: 'done', 
      userMessage: result.userMessage,
      assistantMessage: result.assistantMessage
    })}\n\n`);
    res.end();
  } catch (error) {
    console.error('Chat streaming route error:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', message: error.message })}\n\n`);
    res.end();
  }
});

/**
 * POST /api/chat/messages - Отправить сообщение и получить ответ ассистента
 */
router.post('/messages', async (req, res) => {
  const { sessionId, userId, content } = req.body;

  try {
    // Обрабатываем сообщение через processUserMessage с OpenAI
    const result = await chatService.processUserMessage(sessionId, userId, content, req);

  sendSuccess(res, {
    userMessage: {
      id: result.userMessage.id,
      sessionId: result.userMessage.sessionId,
      userId: result.userMessage.userId,
      content: result.userMessage.content,
      role: result.userMessage.role,
      timestamp: result.userMessage.timestamp
    },
    assistantMessage: {
      id: result.assistantMessage.id,
      sessionId: result.assistantMessage.sessionId,
      userId: result.assistantMessage.userId,
      content: result.assistantMessage.content,
      role: result.assistantMessage.role,
      timestamp: result.assistantMessage.timestamp
    }
  });
  } catch (error) {
    console.error('Chat messages error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/chat/voice-messages - Voice message для голосовых сессий
 */
router.post('/voice-messages', validateBody(sendMessageSchema), async (req, res) => {
  const { sessionId, userId, content } = req.body;

  const result = await chatService.processVoiceMessage(sessionId, userId, content, req);

  sendSuccess(res, {
    sessionId,
    content: result.assistantMessage,
    role: 'assistant',
    timestamp: Date.now()
  });
});

module.exports = router;
