# chat — Текстовый чат с ИИ

## Обзор

Модуль `chat` обеспечивает текстовое общение пользователей с ИИ-психологом. Включает обработку сообщений, генерацию ответов, управление памятью разговора и интеграцию с различными LLM.

## Архитектура

```
chat/
├── chat.service.js    # Бизнес-логика чата
├── chat.routes.js     # REST API
├── chat.repo.js       # Работа с БД
└── chat.validators.js # Joi схемы валидации
```

## Схема базы данных

```sql
-- Сообщения чата
CREATE TABLE chat_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  call_id TEXT REFERENCES audio_calls(id),    -- Может быть NULL для текстового чата
  message TEXT NOT NULL,                      -- Сообщение пользователя
  response TEXT NOT NULL,                     -- Ответ ИИ
  timestamp INTEGER NOT NULL
);

-- Память разговора
CREATE TABLE conversation_memory (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  user_message TEXT NOT NULL,
  ai_response TEXT NOT NULL,
  call_id TEXT REFERENCES audio_calls(id),
  timestamp INTEGER NOT NULL
);

-- Индексы
CREATE INDEX chat_messages_user_id_idx ON chat_messages(user_id);
CREATE INDEX chat_messages_call_id_idx ON chat_messages(call_id);
CREATE INDEX conversation_memory_user_id_idx ON conversation_memory(user_id);
```

## API Endpoints

### POST /api/chat

Отправка сообщения пользователем и получение ответа ИИ.

**Запрос:**
```json
{
  "message": "Привет! У меня проблемы со сном. Что посоветуешь?",
  "userId": "user_abc123",
  "callId": "call_def456",
  "context": [
    {
      "role": "user",
      "content": "Ранее я говорил о стрессе на работе"
    },
    {
      "role": "assistant",
      "content": "Давайте обсудим способы борьбы со стрессом"
    }
  ]
}
```

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "response": "Привет! Проблемы со сном могут быть вызваны различными факторами. Давайте разберемся подробнее...",
    "messageId": "msg_ghi789",
    "timestamp": 1703123456789
  }
}
```

### GET /api/users/:userId/chat

Получение истории чата пользователя.

**Query параметры:**
- `limit` — количество сообщений (макс 50, по умолчанию 20)
- `offset` — смещение для пагинации
- `callId` — фильтр по конкретному звонку

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "messages": [
      {
        "id": "msg_ghi789",
        "message": "Привет! У меня проблемы со сном...",
        "response": "Привет! Проблемы со сном могут быть...",
        "timestamp": 1703123456789
      }
    ],
    "total": 1
  }
}
```

## ChatService — бизнес-логика

### processMessage — обработка сообщения пользователя

```javascript
async processMessage(userId, message, callId = null, context = []) {
  try {
    // Валидация входных данных
    if (!message || message.trim().length === 0) {
      throw new Error('Message cannot be empty');
    }

    // Получение профиля пользователя
    const profile = await profilesService.getUserProfile(userId);
    if (!profile) {
      throw new Error('User profile not found');
    }

    // Получение истории разговора для контекста
    const conversationHistory = await this.getConversationHistory(userId, callId, 10);

    // Подготовка контекста для LLM
    const fullContext = [
      ...conversationHistory,
      ...context,
      {
        role: 'user',
        content: message
      }
    ];

    // Генерация ответа через LLM
    const aiResponse = await llmService.generateResponse({
      message,
      context: fullContext,
      profile,
      callId,
      userId
    });

    // Сохранение в БД
    const messageId = await chatRepo.saveMessage({
      userId,
      callId,
      message: message.trim(),
      response: aiResponse,
      timestamp: Date.now()
    });

    // Обновление памяти разговора
    await memoryService.updateMemory(userId, message, aiResponse, callId);

    // Метрики
    metrics.incrementCounter('chat_messages_processed');
    metrics.recordTiming('chat_response_time', Date.now() - startTime);

    return {
      response: aiResponse,
      messageId,
      timestamp: Date.now()
    };

  } catch (error) {
    // Логирование ошибки
    logger.structuredLog('error', 'chat', 'Message processing failed', error, {
      userId,
      messageLength: message?.length,
      callId
    });

    throw error;
  }
}
```

### getConversationHistory — получение контекста

```javascript
async getConversationHistory(userId, callId = null, limit = 10) {
  // Если указан callId — получаем сообщения только этого звонка
  if (callId) {
    return await chatRepo.getMessagesByCallId(callId, limit);
  }

  // Иначе — последние сообщения пользователя
  const messages = await chatRepo.getRecentMessages(userId, limit);

  // Преобразование в формат для LLM
  return messages.map(msg => [
    { role: 'user', content: msg.message },
    { role: 'assistant', content: msg.response }
  ]).flat();
}
```

## Интеграция с LLM

### LLM Service

```javascript
// llmService.generateResponse
async generateResponse({ message, context, profile, callId, userId }) {
  // Подготовка промпта
  const systemPrompt = this.buildSystemPrompt(profile);
  const userPrompt = this.buildUserPrompt(message, context);

  // Выбор модели в зависимости от сложности
  const model = this.selectModel(message, profile);

  // Генерация ответа
  const response = await this.callLLM(model, systemPrompt, userPrompt);

  // Пост-обработка
  const processedResponse = this.postProcess(response, profile);

  return processedResponse;
}

buildSystemPrompt(profile) {
  return `You are a professional psychologist helping ${profile.name}.
  Age: ${profile.age}, Gender: ${profile.gender}
  Previous issues discussed: ${profile.issues || 'none mentioned'}

  Guidelines:
  - Be empathetic and supportive
  - Ask open-ended questions
  - Suggest practical solutions
  - Maintain professional boundaries
  `;
}

selectModel(message, profile) {
  // Легкие вопросы — быстрая модель
  if (message.length < 100 && profile.complexity === 'low') {
    return 'gpt-3.5-turbo';
  }

  // Сложные темы — мощная модель
  return 'gpt-4';
}
```

## ChatRepo — работа с базой данных

### Основные методы

```javascript
class ChatRepo {

  // Сохранение сообщения
  async saveMessage({ userId, callId, message, response, timestamp }) {
    const messageId = generateId();

    await db.insert(chatMessages).values({
      id: messageId,
      userId,
      callId,
      message,
      response,
      timestamp
    });

    return messageId;
  }

  // Получение сообщений звонка
  async getMessagesByCallId(callId, limit = 20) {
    return await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.callId, callId))
      .orderBy(chatMessages.timestamp)
      .limit(limit);
  }

  // Последние сообщения пользователя
  async getRecentMessages(userId, limit = 20) {
    return await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.userId, userId))
      .orderBy(desc(chatMessages.timestamp))
      .limit(limit);
  }

  // Статистика чата
  async getUserStats(userId, dateFrom = null, dateTo = null) {
    let whereClause = eq(chatMessages.userId, userId);

    if (dateFrom) {
      whereClause = and(whereClause, gte(chatMessages.timestamp, dateFrom));
    }
    if (dateTo) {
      whereClause = and(whereClause, lte(chatMessages.timestamp, dateTo));
    }

    const messages = await db
      .select({
        count: count(),
        avgLength: avg(length(chatMessages.message))
      })
      .from(chatMessages)
      .where(whereClause);

    return messages[0];
  }
}
```

## Memory Service — управление памятью разговора

### Обновление памяти

```javascript
async updateMemory(userId, userMessage, aiResponse, callId = null) {
  // Извлечение ключевых тем
  const topics = await this.extractTopics(userMessage + ' ' + aiResponse);

  // Сохранение в память
  await memoryRepo.save({
    userId,
    userMessage,
    aiResponse,
    topics: JSON.stringify(topics),
    callId,
    timestamp: Date.now()
  });

  // Очистка старой памяти (старше 30 дней)
  await this.cleanupOldMemory(userId, 30 * 24 * 60 * 60 * 1000);
}
```

### Использование памяти в контексте

```javascript
async getRelevantMemory(userId, currentMessage, limit = 5) {
  // Поиск релевантных воспоминаний
  const memories = await memoryRepo.findSimilar(userId, currentMessage, limit);

  // Ранжирование по релевантности
  return memories
    .map(memory => ({
      ...memory,
      relevance: this.calculateRelevance(currentMessage, memory.userMessage)
    }))
    .sort((a, b) => b.relevance - a.relevance);
}
```

## Валидация данных

### Joi схемы

```javascript
// Отправка сообщения
const sendMessageSchema = Joi.object({
  message: Joi.string().min(1).max(2000).required(),
  userId: Joi.string().required(),
  callId: Joi.string().allow(null).default(null),
  context: Joi.array().items(
    Joi.object({
      role: Joi.string().valid('user', 'assistant').required(),
      content: Joi.string().required()
    })
  ).default([])
});

// Получение истории
const getChatHistoryParamsSchema = Joi.object({
  userId: Joi.string().required()
});

const getChatHistorySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(50).default(20),
  offset: Joi.number().integer().min(0).default(0),
  callId: Joi.string().allow(null)
});
```

## Безопасность и модерация

### Фильтрация контента

```javascript
// Проверка на вредный контент
async moderateContent(message) {
  const moderation = await openai.moderations.create({
    input: message
  });

  if (moderation.results[0].flagged) {
    throw new Error('Message contains inappropriate content');
  }
}

// Ограничение частоты сообщений
async checkRateLimit(userId) {
  const recentMessages = await chatRepo.countRecentMessages(
    userId,
    Date.now() - 60000 // Последняя минута
  );

  if (recentMessages > 10) { // Макс 10 сообщений в минуту
    throw new Error('Rate limit exceeded');
  }
}
```

## Производительность и оптимизация

### Кэширование контекста

```javascript
// Redis кэш для часто используемого контекста
async getCachedContext(userId, callId) {
  const cacheKey = `chat:context:${userId}:${callId || 'global'}`;

  let context = await redis.get(cacheKey);
  if (!context) {
    context = await this.buildContext(userId, callId);
    await redis.setex(cacheKey, 300, JSON.stringify(context)); // 5 минут
  }

  return JSON.parse(context);
}
```

### Асинхронная обработка

```javascript
// Очередь для тяжелых операций
async processMessage(userId, message, callId) {
  // Быстрый ответ
  const quickResponse = await this.generateQuickResponse(message);

  // Отправка ответа пользователю
  this.sendResponse(userId, quickResponse);

  // Асинхронная глубокая обработка
  queue.add('deep-processing', {
    userId,
    message,
    callId,
    quickResponse
  });
}
```

## Мониторинг и метрики

### Метрики производительности

```javascript
// В processMessage
const startTime = Date.now();

// После генерации ответа
metrics.recordTiming('chat_response_time', Date.now() - startTime);
metrics.recordGauge('chat_active_users', await this.getActiveUsersCount());

// Метрики качества
if (aiResponse.length > 500) {
  metrics.incrementCounter('chat_long_responses');
}

if (aiResponse.includes('?')) {
  metrics.incrementCounter('chat_questions_asked');
}
```

### Логирование

```javascript
logger.structuredLog('info', 'chat', 'Message processed', null, {
  userId,
  messageLength: message.length,
  responseLength: aiResponse.length,
  callId,
  processingTime: Date.now() - startTime
});
```

## Тестирование

### Unit тесты

```javascript
describe('ChatService', () => {
  test('should process message and save to database', async () => {
    const userId = 'user123';
    const message = 'Hello, I need help with anxiety';

    // Mock LLM service
    llmService.generateResponse.mockResolvedValue('I understand your concern...');

    const result = await chatService.processMessage(userId, message);

    expect(result.response).toContain('understand');
    expect(result.messageId).toBeDefined();

    // Проверка сохранения в БД
    const savedMessage = await chatRepo.getMessageById(result.messageId);
    expect(savedMessage.message).toBe(message);
  });

  test('should reject empty messages', async () => {
    await expect(chatService.processMessage('user123', '')).rejects.toThrow('empty');
  });
});
```

### E2E тесты

```typescript
describe('Chat API', () => {
  test('complete conversation flow', async ({ request }) => {
    // Авторизация
    const authResponse = await request.post('/api/auth/login', {
      data: { email: 'test@example.com', password: 'password' }
    });

    const token = authResponse.token;

    // Отправка сообщения
    const chatResponse = await request.post('/api/chat', {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        message: 'I feel stressed about work',
        userId: 'user123'
      }
    });

    expect(chatResponse.status()).toBe(200);
    expect(chatResponse.data.response).toBeTruthy();

    // Проверка сохранения
    const historyResponse = await request.get('/api/users/user123/chat', {
      headers: { Authorization: `Bearer ${token}` }
    });

    expect(historyResponse.data.messages).toHaveLength(1);
  });
});
```

## Расширение функциональности

### Поддержка разных типов контента

```javascript
// Мультимодальный чат (текст + изображения)
async processMultimediaMessage(userId, message, images = []) {
  // Анализ изображений
  const imageAnalysis = await visionService.analyzeImages(images);

  // Генерация ответа с учетом визуального контекста
  const response = await llmService.generateResponse({
    message,
    images: imageAnalysis,
    userId
  });

  return response;
}
```

### Интеграция с внешними сервисами

```javascript
// Подключение к CRM системам
async syncWithCRM(userId, message, response) {
  if (message.includes('appointment') || response.includes('schedule')) {
    await crmService.createLead(userId, {
      topic: 'appointment_request',
      message,
      priority: 'high'
    });
  }
}
```

Этот модуль обеспечивает полноценное текстовое общение с ИИ-психологом, включая контекст разговора, память и интеграцию с различными LLM для качественных ответов.