# audioCalls — Управление аудио звонками

## Обзор

Модуль `audioCalls` отвечает за учет и хранение записей аудио звонков в базе данных. Включает создание записей звонков, обновление статуса, сохранение метаданных и аналитику использования.

## Архитектура

```
audioCalls/
├── audioCalls.service.js    # Бизнес-логика
├── audioCalls.routes.js     # REST API
├── audioCalls.repo.js       # Работа с БД
└── audioCalls.validators.js # Joi схемы валидации
```

## Схема базы данных

```sql
CREATE TABLE audio_calls (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  started_at INTEGER NOT NULL,        -- Timestamp начала звонка
  ended_at INTEGER,                   -- Timestamp окончания
  duration INTEGER NOT NULL,          -- Длительность в секундах
  status TEXT DEFAULT 'completed',    -- 'active', 'completed', 'failed'
  notes TEXT,                         -- Summary или дополнительные заметки
  created_at INTEGER NOT NULL
);

-- Индекс для быстрого поиска звонков пользователя
CREATE INDEX audio_calls_user_id_idx ON audio_calls(userId);
```

## API Endpoints

### POST /api/audio-calls

Создание новой записи звонка.

**Запрос:**
```json
{
  "userId": "user_abc123"
}
```

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "id": "call_def456",
    "user_id": "user_abc123",
    "started_at": 1703123456789,
    "status": "active"
  }
}
```

### PUT /api/audio-calls/:callId/end

Завершение звонка с сохранением результатов.

**Запрос:**
```json
{
  "duration": 245,
  "notes": "Пользователь обсудил проблемы со стрессом. Рекомендованы дыхательные упражнения."
}
```

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "id": "call_def456",
    "duration": 245,
    "status": "completed",
    "notes": "Пользователь обсудил проблемы со стрессом..."
  }
}
```

### GET /api/users/:userId/audio-calls

Получение истории звонков пользователя.

**Query параметры:**
- `limit` — количество записей (макс 100, по умолчанию 10)
- `offset` — смещение для пагинации (по умолчанию 0)

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "calls": [
      {
        "id": "call_def456",
        "started_at": 1703123456789,
        "ended_at": 1703123703234,
        "duration": 245,
        "status": "completed",
        "notes": "Обсудили техники релаксации"
      }
    ],
    "total": 1
  }
}
```

### GET /api/audio-calls/:callId

Получение детальной информации о звонке.

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "id": "call_def456",
    "user_id": "user_abc123",
    "started_at": 1703123456789,
    "ended_at": 1703123703234,
    "duration": 245,
    "status": "completed",
    "notes": "Подробное резюме разговора...",
    "created_at": 1703123456789
  }
}
```

## AudioCallsService — бизнес-логика

### createAudioCall — создание записи звонка

```javascript
async createAudioCall(userId, notes = null) {
  // Проверка существования пользователя
  const user = await usersRepo.findById(userId);
  if (!user) {
    const e = new Error('User not found');
    e.status = 404;
    throw e;
  }

  // Создание записи
  const callData = {
    id: generateId(),
    userId,
    startedAt: Date.now(),
    duration: 0,
    status: 'active',
    notes,
    createdAt: Date.now()
  };

  const call = await audioCallsRepo.create(callData);

  // Логирование
  logger.structuredLog('info', 'audio-calls', 'Audio call created', null, {
    callId: call.id,
    userId
  });

  return call;
}
```

### endAudioCall — завершение звонка

```javascript
async endAudioCall(callId, duration, notes = null) {
  // Проверка существования звонка
  const existingCall = await audioCallsRepo.findById(callId);
  if (!existingCall) {
    const e = new Error('Audio call not found');
    e.status = 404;
    throw e;
  }

  // Валидация данных
  if (duration < 0) {
    const e = new Error('Invalid duration');
    e.status = 400;
    throw e;
  }

  // Обновление записи
  const updateData = {
    endedAt: Date.now(),
    duration,
    status: 'completed'
  };

  if (notes !== null) {
    updateData.notes = notes;
  }

  const call = await audioCallsRepo.update(callId, updateData);

  // Логирование
  logger.structuredLog('info', 'audio-calls', 'Audio call ended', null, {
    callId,
    userId: existingCall.userId,
    duration,
    hasNotes: !!notes
  });

  return call;
}
```

### getUserAudioCalls — получение истории звонков

```javascript
async getUserAudioCalls(userId, limit = 10, offset = 0) {
  // Проверка доступа (если нужно)
  const user = await usersRepo.findById(userId);
  if (!user) {
    const e = new Error('User not found');
    e.status = 404;
    throw e;
  }

  // Получение звонков
  const calls = await audioCallsRepo.findByUserId(userId, limit, offset);

  return calls;
}
```

### Аналитика использования

```javascript
async getUserStats(userId, dateFrom = null, dateTo = null) {
  // Общее количество звонков
  const totalCalls = await audioCallsRepo.countByUserId(userId, dateFrom, dateTo);

  // Общая длительность
  const totalDuration = await audioCallsRepo.sumDurationByUserId(userId, dateFrom, dateTo);

  // Средняя длительность
  const avgDuration = totalCalls > 0 ? Math.round(totalDuration / totalCalls) : 0;

  // Звонки по статусам
  const callsByStatus = await audioCallsRepo.countByStatus(userId, dateFrom, dateTo);

  return {
    totalCalls,
    totalDuration,
    avgDuration,
    callsByStatus
  };
}
```

## AudioCallsRepo — работа с базой данных

### Основные методы

```javascript
class AudioCallsRepo {

  // Создание записи
  async create(callData) {
    const result = await db.insert(audioCalls).values(callData).returning();
    return result[0];
  }

  // Поиск по ID
  async findById(callId) {
    const result = await db
      .select()
      .from(audioCalls)
      .where(eq(audioCalls.id, callId))
      .limit(1);

    return result[0] || null;
  }

  // Обновление записи
  async update(callId, updateData) {
    const result = await db
      .update(audioCalls)
      .set(updateData)
      .where(eq(audioCalls.id, callId))
      .returning();

    return result[0] || null;
  }

  // Звонки пользователя с пагинацией
  async findByUserId(userId, limit = 10, offset = 0) {
    return await db
      .select()
      .from(audioCalls)
      .where(eq(audioCalls.userId, userId))
      .orderBy(desc(audioCalls.startedAt))
      .limit(limit)
      .offset(offset);
  }

  // Статистика
  async countByUserId(userId, dateFrom = null, dateTo = null) {
    let whereClause = eq(audioCalls.userId, userId);

    if (dateFrom) {
      whereClause = and(whereClause, gte(audioCalls.startedAt, dateFrom));
    }
    if (dateTo) {
      whereClause = and(whereClause, lte(audioCalls.startedAt, dateTo));
    }

    const result = await db
      .select({ count: count() })
      .from(audioCalls)
      .where(whereClause);

    return result[0]?.count || 0;
  }

  // Суммарная длительность
  async sumDurationByUserId(userId, dateFrom = null, dateTo = null) {
    let whereClause = eq(audioCalls.userId, userId);

    if (dateFrom) {
      whereClause = and(whereClause, gte(audioCalls.startedAt, dateFrom));
    }
    if (dateTo) {
      whereClause = and(whereClause, lte(audioCalls.startedAt, dateTo));
    }

    const result = await db
      .select({ sum: sum(audioCalls.duration) })
      .from(audioCalls)
      .where(whereClause);

    return result[0]?.sum || 0;
  }
}
```

## Валидация данных

### Joi схемы

```javascript
// Создание звонка
const createAudioCallSchema = Joi.object({
  userId: Joi.string().required(),
  notes: Joi.string().max(1000).allow(null).default(null)
});

// Завершение звонка
const endAudioCallParamsSchema = Joi.object({
  callId: Joi.string().required()
});

const endAudioCallSchema = Joi.object({
  duration: Joi.number().integer().min(0).required(),
  notes: Joi.string().max(10000).allow(null).default(null)
});

// Получение истории звонков
const getUserAudioCallsParamsSchema = Joi.object({
  userId: Joi.string().required()
});

const getUserAudioCallsSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(10),
  offset: Joi.number().integer().min(0).default(0)
});
```

## Middleware и безопасность

### Проверка аутентификации

```javascript
// В routes.js
router.put('/:callId/end', validateParams(endAudioCallParamsSchema), validateBody(endAudioCallSchema), async (req, res) => {
  try {
    // Проверка что пользователь завершает свой звонок
    const call = await audioCallsService.getAudioCallById(req.params.callId);
    if (!call) {
      return sendError(res, new Error('Audio call not found'), 404);
    }

    if (call.userId !== req.user?.id) {
      return sendError(res, new Error('Access denied'), 403);
    }

    const { duration, notes } = req.body;
    const result = await audioCallsService.endAudioCall(req.params.callId, duration, notes);
    sendSuccess(res, result);
  } catch (error) {
    sendError(res, error);
  }
});
```

## Мониторинг и аналитика

### Метрики использования

```javascript
// В service.js
async createAudioCall(userId, notes) {
  // ... создание звонка

  // Метрики
  metrics.incrementCounter('audio_calls_created');
  metrics.recordGauge('active_audio_calls', await this.getActiveCallsCount());

  return call;
}

async endAudioCall(callId, duration, notes) {
  // ... завершение звонка

  // Метрики
  metrics.incrementCounter('audio_calls_completed');
  metrics.recordTiming('audio_call_duration', duration * 1000); // в ms
  metrics.recordGauge('active_audio_calls', await this.getActiveCallsCount());

  return call;
}
```

### Логирование событий

```javascript
// Структурированное логирование
logger.structuredLog('info', 'audio-calls', 'Audio call started', null, {
  callId: call.id,
  userId,
  userAgent: req.headers['user-agent'],
  ip: req.ip
});

logger.structuredLog('info', 'audio-calls', 'Audio call completed', null, {
  callId,
  duration,
  hasSummary: !!notes
});
```

## Производительность

### Оптимизации БД

1. **Индекс на user_id** для быстрого поиска звонков пользователя
2. **Пагинация** для больших объемов данных
3. **Кэширование** часто запрашиваемой статистики

### API оптимизации

```javascript
// Пакетные операции для аналитики
router.get('/users/:userId/audio-calls/stats', async (req, res) => {
  try {
    const { userId } = req.params;
    const { dateFrom, dateTo } = req.query;

    const stats = await audioCallsService.getUserStats(userId, dateFrom, dateTo);
    sendSuccess(res, stats);
  } catch (error) {
    sendError(res, error);
  }
});
```

## Тестирование

### Unit тесты

```javascript
describe('AudioCallsService', () => {
  test('should create audio call', async () => {
    const userId = 'user123';
    const call = await service.createAudioCall(userId, 'Test notes');

    expect(call.id).toBeDefined();
    expect(call.userId).toBe(userId);
    expect(call.status).toBe('active');
  });

  test('should end audio call with duration', async () => {
    const callId = 'call123';
    const duration = 300; // 5 minutes
    const notes = 'Good conversation about stress management';

    const result = await service.endAudioCall(callId, duration, notes);

    expect(result.id).toBe(callId);
    expect(result.duration).toBe(duration);
    expect(result.notes).toBe(notes);
    expect(result.status).toBe('completed');
  });
});
```

### Integration тесты

```javascript
describe('Audio Calls API', () => {
  test('full call lifecycle', async () => {
    // Создание звонка
    const createResponse = await request(app)
      .post('/api/audio-calls')
      .set('Authorization', 'Bearer test-token')
      .send({ userId: 'user123' });

    expect(createResponse.status).toBe(200);
    const callId = createResponse.body.data.id;

    // Имитация звонка (ожидание)
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Завершение звонка
    const endResponse = await request(app)
      .put(`/api/audio-calls/${callId}/end`)
      .set('Authorization', 'Bearer test-token')
      .send({
        duration: 60,
        notes: 'Helpful session about anxiety'
      });

    expect(endResponse.status).toBe(200);
    expect(endResponse.body.data.status).toBe('completed');
  });
});
```

Этот модуль обеспечивает надежный учет всех аудио взаимодействий пользователей с системой, предоставляя данные для аналитики, биллинга и улучшения качества обслуживания.