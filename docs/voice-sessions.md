# voice-sessions — Управление Voice API сессиями

## Обзор

Модуль `voice-sessions` отвечает за создание и управление сессиями Voice API. Включает интеграцию с внешним Voice Control сервером, управление токенами, сохранение summary разговоров и валидацию доступа.

## Архитектура

```
voice-sessions/
├── voice-sessions.service.js    # Бизнес-логика
├── voice-sessions.routes.js     # REST API
├── voice-sessions.repo.js       # Работа с БД
└── voice-sessions.validators.js # Joi схемы валидации
```

## Схема базы данных

```sql
CREATE TABLE voice_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  external_session_id TEXT,           -- ID сессии от Voice Control
  agent_id TEXT NOT NULL,             -- 'psychologist', 'lawyer', etc.
  ws_url TEXT,                        -- WebSocket URL для клиента
  token TEXT,                         -- Короткоживущий токен
  expires_at INTEGER,                 -- Время истечения токена
  status TEXT DEFAULT 'active',       -- 'active', 'completed', 'failed'
  started_at INTEGER,
  ended_at INTEGER,
  metadata TEXT,                      -- JSON с доп. информацией
  summary TEXT DEFAULT '',            -- Резюме разговора
  end_reason TEXT DEFAULT '',         -- 'user_hangup', 'timeout', 'error'
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Индексы для производительности
CREATE INDEX voice_sessions_user_id_idx ON voice_sessions(user_id);
CREATE INDEX voice_sessions_external_session_id_idx ON voice_sessions(external_session_id);
CREATE INDEX voice_sessions_status_idx ON voice_sessions(status);
```

## API Endpoints

### POST /api/voice-sessions

Создание новой Voice API сессии.

**Запрос:**
```json
{
  "agentId": "psychologist",
  "metadata": {
    "source": "web",
    "userAgent": "Chrome/120.0"
  }
}
```

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "id": "sess_abc123",
    "external_session_id": "vc_sess_456",
    "agent_id": "psychologist",
    "ws_url": "ws://voice-api.example.com/session/vc_sess_456",
    "token": "jwt_token_here",
    "expires_at": 1703123456789
  }
}
```

### POST /api/voice-sessions/:id/end

Завершение сессии и получение summary.

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "sessionId": "sess_abc123",
    "summary": "Пользователь обсудил проблемы со сном и получил рекомендации по улучшению режима дня."
  }
}
```

### GET /api/voice-sessions/active

Получение активных сессий пользователя.

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "sessions": [
      {
        "id": "sess_abc123",
        "agent_id": "psychologist",
        "status": "active",
        "started_at": 1703123400000
      }
    ]
  }
}
```

## VoiceSessionsService — бизнес-логика

### createVoiceSession — создание сессии

```javascript
async createVoiceSession(userId, agentId, metadata = {}) {
  // Вызов Voice Control API
  const vcResponse = await this.callVoiceApiCreateSession(agentId, {
    user_id: userId,
    ...metadata
  });

  // Сохранение в БД
  const session = await voiceSessionsRepo.create({
    id: generateId(),
    userId,
    externalSessionId: vcResponse.session_id,
    agentId,
    wsUrl: vcResponse.ws_url,
    token: vcResponse.token,
    expiresAt: vcResponse.expires_at,
    metadata: JSON.stringify(metadata),
    createdAt: Date.now(),
    updatedAt: Date.now()
  });

  return this.serializeSession(session);
}
```

### endVoiceSession — завершение с summary

```javascript
async endVoiceSession(userId, sessionId, endReason = 'user_hangup') {
  // Проверка доступа
  const session = await voiceSessionsRepo.findByIdForUser(sessionId, userId);
  if (!session) {
    const e = new Error('Voice session not found');
    e.status = 404;
    throw e;
  }

  let summary = '';

  // Если есть external_session_id — завершаем на Voice Control
  if (session.externalSessionId) {
    try {
      const vcData = await this.callVoiceControlEndSession(session.externalSessionId);
      summary = vcData.summary || '';
    } catch (err) {
      logger.structuredLog('error', 'voice-sessions',
        'VoiceControl end failed', err, { sessionId, externalSessionId: session.externalSessionId });
      summary = '';
    }
  }

  // Обновление в БД
  await voiceSessionsRepo.endSession(sessionId, userId, {
    status: 'completed',
    endedAt: Date.now(),
    updatedAt: Date.now(),
    summary,
    endReason
  });

  return { sessionId, summary };
}
```

### callVoiceApiCreateSession — интеграция с Voice Control

```javascript
async _callVoiceApiCreateSession(agentId, metadata) {
  const VOICE_API_URL = process.env.VOICE_CONTROL_URL || 'http://localhost:8080';
  const VOICE_API_KEY = process.env.VOICE_API_KEY;

  const response = await fetch(`${VOICE_API_URL}/v1/voice/sessions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${VOICE_API_KEY}`
    },
    body: JSON.stringify({
      agent_id: agentId,
      metadata
    })
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Voice Control API error: ${response.status} ${error}`);
  }

  return await response.json();
}
```

### callVoiceControlEndSession — получение summary

```javascript
async callVoiceControlEndSession(externalSessionId) {
  const VOICE_API_URL = process.env.VOICE_CONTROL_URL || 'http://localhost:8080';
  const VOICE_API_KEY = process.env.VOICE_API_KEY;

  const response = await fetch(
    `${VOICE_API_URL}/v1/voice/sessions/${externalSessionId}/end`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${VOICE_API_KEY}`
      }
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Voice Control end session error: ${response.status} ${error}`);
  }

  return await response.json(); // { summary: "..." }
}
```

## VoiceSessionsRepo — работа с базой данных

### Основные методы

```javascript
class VoiceSessionsRepo {

  // Создание сессии
  async create(sessionData) {
    return await db.insert(voiceSessions).values(sessionData).returning();
  }

  // Поиск по ID с проверкой доступа
  async findByIdForUser(sessionId, userId) {
    return await db
      .select()
      .from(voiceSessions)
      .where(and(
        eq(voiceSessions.id, sessionId),
        eq(voiceSessions.userId, userId)
      ))
      .limit(1);
  }

  // Завершение сессии
  async endSession(sessionId, userId, updateData) {
    return await db
      .update(voiceSessions)
      .set({
        ...updateData,
        updatedAt: Date.now()
      })
      .where(and(
        eq(voiceSessions.id, sessionId),
        eq(voiceSessions.userId, userId)
      ));
  }

  // Активные сессии пользователя
  async getActiveUserSessions(userId) {
    return await db
      .select()
      .from(voiceSessions)
      .where(and(
        eq(voiceSessions.userId, userId),
        eq(voiceSessions.status, 'active')
      ));
  }
}
```

## Валидация данных

### Joi схемы

```javascript
// Создание сессии
const createVoiceSessionSchema = Joi.object({
  agentId: Joi.string().valid('psychologist', 'lawyer', 'consultant').required(),
  metadata: Joi.object().default({})
});

// Завершение сессии
const endVoiceSessionParamsSchema = Joi.object({
  id: Joi.string().required()
});

const endVoiceSessionSchema = Joi.object({
  reason: Joi.string().valid('user_hangup', 'timeout', 'error').default('user_hangup')
});

// Получение сессий
const getVoiceSessionParamsSchema = Joi.object({
  sessionId: Joi.string().required()
});

const getUserVoiceSessionsParamsSchema = Joi.object({
  userId: Joi.string().required()
});

const getUserVoiceSessionsSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(10),
  offset: Joi.number().integer().min(0).default(0)
});
```

## Middleware и безопасность

### Проверка аутентификации

```javascript
// В routes.js
router.post('/:id/end', validateParams(endVoiceSessionParamsSchema), async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return sendError(res, new Error('User not authenticated'), 401);

    const sessionId = req.params.id;
    const { reason } = req.body || {};

    const result = await voiceSessionsService.endVoiceSession(userId, sessionId, reason);
    sendSuccess(res, result);
  } catch (error) {
    sendError(res, error);
  }
});
```

### Структурированное логирование

```javascript
// Логирование операций
logger.structuredLog('info', 'voice-sessions', 'Session created', null, {
  userId,
  sessionId,
  agentId,
  externalSessionId
});

// Логирование ошибок
logger.structuredLog('error', 'voice-sessions', 'VoiceControl API error', error, {
  userId,
  agentId,
  statusCode: response.status
});
```

## Обработка ошибок

### Типы ошибок

```javascript
class VoiceSessionError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'VoiceSessionError';
  }
}

// Примеры использования
if (!session) {
  throw new VoiceSessionError('Voice session not found', 404);
}

if (!response.ok) {
  throw new VoiceSessionError(`Voice Control API error: ${response.status}`, 502);
}
```

## Производительность и масштабируемость

### Оптимизации

1. **Индексы БД** для быстрого поиска сессий
2. **Кэширование** часто используемых данных
3. **Connection pooling** для внешних API
4. **Graceful degradation** при недоступности Voice Control

### Мониторинг

```javascript
// Метрики
metrics.incrementCounter('voice_sessions_created');
metrics.recordTiming('voice_session_create_duration', Date.now() - startTime);

// Health checks
app.get('/health/voice-api', async (req, res) => {
  try {
    await voiceSessionsService.healthCheck();
    res.json({ status: 'ok' });
  } catch (error) {
    res.status(503).json({ status: 'error', message: error.message });
  }
});
```

## Конфигурация

### Переменные окружения

```bash
VOICE_CONTROL_URL=http://localhost:8080
VOICE_API_KEY=your-voice-api-key
VOICE_WS_PUBLIC_HOST=your-domain.com
VOICE_WS_PUBLIC_PORT=443
VOICE_WS_PUBLIC_PATH=/ws
```

### Таймауты и лимиты

```javascript
const CONFIG = {
  VOICE_API_TIMEOUT: 30000,      // 30 секунд
  SESSION_EXPIRY_BUFFER: 300000, // 5 минут до истечения
  MAX_CONCURRENT_SESSIONS: 10,   // На пользователя
  CLEANUP_INTERVAL: 3600000      // Очистка каждый час
};
```

## Тестирование

### Unit тесты

```javascript
describe('VoiceSessionsService', () => {
  test('should create session successfully', async () => {
    const mockVcResponse = {
      session_id: 'vc_123',
      ws_url: 'ws://example.com/session/vc_123',
      token: 'jwt_456',
      expires_at: Date.now() + 3600000
    };

    // Mock Voice Control API
    fetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve(mockVcResponse)
    });

    const result = await service.createVoiceSession('user123', 'psychologist');

    expect(result.id).toBeDefined();
    expect(result.external_session_id).toBe('vc_123');
  });
});
```

### Integration тесты

```javascript
describe('Voice Sessions API', () => {
  test('POST /api/voice-sessions creates session', async () => {
    const response = await request(app)
      .post('/api/voice-sessions')
      .set('Authorization', 'Bearer test-token')
      .send({ agentId: 'psychologist' });

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.data).toHaveProperty('ws_url');
  });
});
```

Этот модуль обеспечивает надежную интеграцию с Voice API, управление сессиями и сохранение результатов разговоров для аналитики и улучшения сервиса.