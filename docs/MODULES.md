# Документация модулей проекта "Психолог"

## Обзор проекта

**Психолог** — это веб-приложение для психологической помощи, включающее:
- Аудио звонки с ИИ-психологом через Voice API
- Текстовый чат с ИИ
- Медитации и аффирмации
- Систему оплаты и подписок
- Профиль пользователя с историей сессий

## Архитектура

Проект использует:
- **Frontend**: React + TypeScript + Vite
- **Backend**: Node.js + Express
- **База данных**: SQLite + Drizzle ORM
- **Аудио**: WebRTC + Voice API интеграция
- **Стилизация**: Tailwind CSS + shadcn/ui

---

## 1. Frontend модули

### 1.1. AudioCall.tsx — Основной модуль аудио звонков

**Назначение**: Управление аудио звонками с ИИ-психологом через Voice API.

**Основные функции**:

```typescript
// Управление состоянием звонка
const [isCallActive, setIsCallActive] = useState(false);
const [currentCallId, setCurrentCallId] = useState<string | null>(null);
const [callDuration, setCallDuration] = useState(0);

// Voice API интеграция
const voiceAPI = useVoiceAPI();
const useVoiceAPIMode = useFeatureFlag('voice-api');

// Обработка событий от Voice API
const handleVoiceAPIEvent = (event: VoiceEvent) => {
  switch (event.type) {
    case 'final': {
      const text = (event.text || "").trim();
      if (!text) return;

      // Защита от дублей
      if (text === lastFinalUtteranceRef.current) return;
      lastFinalUtteranceRef.current = text;

      addToConversation('user', text);
      setMarkStatus(`Вы сказали: ${text}`);
      return;
    }
    case 'tts_start':
      isAssistantTTSActiveRef.current = true;
      setMarkStatus('Говорю');
      break;
    // ...
  }
};

// Начать звонок
const startCall = async () => {
  try {
    // Создать запись звонка в БД
    const call = await audioCallApi.createAudioCall(user!.id);
    setCurrentCallId(call.id);

    // Инициализировать Voice API сессию
    if (useVoiceAPIMode) {
      const session = await voiceAPI.createSession('psychologist');
      await voiceAPI.connect(session);
      voiceAPI.onEvent = handleVoiceAPIEvent;
      await startPCMStreaming();
    }

    setIsCallActive(true);
    startCallTimer();
  } catch (error) {
    setError('Не удалось начать звонок');
  }
};

// Закончить звонок
const endCall = async () => {
  isCallActiveRef.current = false;
  setIsCallActive(false);

  let summary = '';
  if (useVoiceAPIMode) {
    summary = await finishVoiceSession();
    voiceAPI.disconnect();
  }

  if (currentCallId) {
    await audioCallApi.endAudioCall(currentCallId, callDuration, summary);
  }
};
```

**Ключевые особенности**:
- Поддержка двух режимов: legacy (MediaRecorder) и Voice API (WebSocket)
- Защита от self-loop (психолог не отвечает сам себе)
- Автоматическое завершение сессий с сохранением summary
- Turn-based диалог (один пользователь → один ответ)

---

### 1.2. useVoiceAPI.ts — Voice API хук

**Назначение**: Управление WebSocket соединением с Voice API сервером.

**Основные функции**:

```typescript
export interface VoiceAPIHook {
  // Состояние
  isConnected: boolean;
  isConnecting: boolean;
  currentSession: VoiceSession | null;
  lastEvent: VoiceEvent | null;

  // Методы
  createSession: (agentId: string, metadata?: Record<string, any>) => Promise<VoiceSession>;
  connect: (session: VoiceSession) => Promise<void>;
  disconnect: () => void;
  sendAudio: (audioData: ArrayBuffer) => void;
}

// Создание сессии
const createSession = useCallback(async (agentId: string, metadata = {}) => {
  const response = await fetch('/api/voice-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ agentId, metadata })
  });

  const payload = await response.json();
  const rawSession = payload?.data ?? payload;

  // Валидация сессии
  if (!rawSession.ws_url || !rawSession.token) {
    throw new Error('Voice session has no ws_url/token');
  }

  return session;
}, [user]);

// Подключение к WebSocket
const connect = useCallback(async (session: VoiceSession) => {
  const wsUrl = `${session.ws_url}?token=${encodeURIComponent(session.token)}`;
  const ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    // Отправляем конфиг с sample_rate 16000
    ws.send(JSON.stringify({ config: { sample_rate: 16000, words: false } }));
    // Уведомляем о подключении
    eventHandlersRef.current.onEvent?.({
      type: 'status',
      text: 'connected',
      session_id: session.id
    });
  };

  // Обработка бинарных данных (WAV аудио)
  ws.onmessage = async (message) => {
    if (message.data instanceof ArrayBuffer) {
      const raw = await toArrayBuffer(message.data);
      const wav = extractPlayableAudio(raw, serverSampleRateRef.current);
      await wavPlayerRef.current?.play(wav);
    }

    // Обработка JSON событий
    const msg = JSON.parse(message.data);

    // Разделение протоколов
    if (msg.event) {
      // Серверные события (ready, reconfigured)
      eventHandlersRef.current.onEvent?.({
        type: 'status',
        text: msg.event
      });
    } else if (msg.type) {
      // Диалоговые события (partial, final, llm_*, tts_*)
      eventHandlersRef.current.onEvent?.(msg);
    }
  };
}, [isConnected, isConnecting]);
```

**Ключевые особенности**:
- Автоматическое переподключение при истечении токена
- Обработка различных форматов аудио (RIFF, AUD0, PCM16LE)
- Отдельная обработка серверных и диалоговых событий
- Управление sample rate сервера

---

### 1.3. useLLM.ts — Хук для работы с ИИ

**Назначение**: Управление текстовым чатом с ИИ-психологом.

**Основные функции**:

```typescript
export const useLLM = ({ userId, callId, onResponseGenerated, onError }) => {

  // Обработка пользовательского сообщения
  const processUserMessage = useCallback(async (message: string) => {
    try {
      // Добавить сообщение пользователя в разговор
      addToConversation('user', message);

      // Отправить запрос к LLM
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          message,
          userId,
          callId,
          context: getConversationHistory()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'LLM request failed');
      }

      // Обработать ответ ИИ
      const aiResponse = data.response;
      addToConversation('assistant', aiResponse);

      // Обновить память разговора
      await updateConversationMemory(message, aiResponse);

      // Вызвать callback
      onResponseGenerated?.(aiResponse);

    } catch (error) {
      onError?.(error);
    }
  }, [userId, callId]);

  // Управление памятью разговора
  const updateConversationMemory = useCallback(async (userMsg, aiResponse) => {
    await fetch('/api/memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        userId,
        userMessage: userMsg,
        aiResponse,
        callId
      })
    });
  }, [userId]);

  return {
    processUserMessage,
    loadUserProfile,
    updateUserProfile,
    updateConversationMemory,
    addToConversation,
    isProcessing: isAIProcessing
  };
};
```

**Ключевые особенности**:
- Управление памятью разговора
- Интеграция с профилем пользователя
- Поддержка контекста разговора
- Обработка ошибок и состояния загрузки

---

### 1.4. audioUtils.ts — Утилиты для работы с аудио

**Назначение**: Кодирование/декодирование аудио, ресэмплинг, конвертация форматов.

**Основные функции**:

```typescript
// PCM Encoder - запись с микрофона
export class PCMEncoder {
  private audioContext: AudioContext;
  private processor: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null; // Убирает эхо
  private stream: MediaStream | null = null;
  private isRecording = false;

  async startRecording(stream: MediaStream, config: PCMConfig, onData: (data: ArrayBuffer) => void) {
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    const source = this.audioContext.createMediaStreamSource(stream);
    this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

    // Убираем эхо через silent gain
    this.silentGain = this.audioContext.createGain();
    this.silentGain.gain.value = 0;

    this.processor.onaudioprocess = (event) => {
      if (!this.isRecording) return;

      const pcmData = this.convertToPCM(event.inputBuffer, config);
      onData(pcmData);
    };

    source.connect(this.processor);
    this.processor.connect(this.silentGain);
    this.silentGain.connect(this.audioContext.destination);

    this.isRecording = true;
  }

  // Ресэмплинг к 16kHz для Voice API
  private convertToPCM(audioBuffer: AudioBuffer, config: PCMConfig): ArrayBuffer | null {
    if (audioBuffer.sampleRate !== 16000) {
      // Линейная интерполяция для ресэмплинга
      const ratio = 16000 / audioBuffer.sampleRate;
      const finalLength = Math.floor(audioBuffer.length * ratio);
      const resampledData = new Float32Array(finalLength);

      for (let i = 0; i < finalLength; i++) {
        const originalIndex = i / ratio;
        const index = Math.floor(originalIndex);
        const fraction = originalIndex - index;

        if (index + 1 < audioBuffer.length) {
          resampledData[i] = channelData[index] * (1 - fraction) +
                           channelData[index + 1] * fraction;
        } else {
          resampledData[i] = channelData[index];
        }
      }

      console.log(`Resampled from ${audioBuffer.sampleRate}Hz to 16000Hz`);
    }

    // Конвертация в 16-bit PCM
    const arrayBuffer = new ArrayBuffer(finalLength * 2);
    const view = new DataView(arrayBuffer);

    for (let i = 0; i < finalLength; i++) {
      const sample = Math.max(-1, Math.min(1, resampledData[i]));
      view.setInt16(i * 2, sample * 0x7FFF, true);
    }

    return arrayBuffer;
  }
}

// PCM Decoder - проигрывание аудио
export class PCMDecoder {
  async decodePCM(pcmData: ArrayBuffer, config: PCMConfig): Promise<AudioBuffer> {
    const audioBuffer = this.audioContext.createBuffer(
      config.channels,
      pcmData.byteLength / (config.bitsPerSample / 8),
      config.sampleRate
    );

    const channelData = audioBuffer.getChannelData(0);
    const view = new DataView(pcmData);

    for (let i = 0; i < channelData.length; i++) {
      if (config.bitsPerSample === 16) {
        channelData[i] = view.getInt16(i * 2, true) / 0x7FFF;
      }
    }

    return audioBuffer;
  }
}
```

**Ключевые особенности**:
- Ресэмплинг к 16kHz для совместимости с Voice API
- Устранение эха через silent gain node
- Поддержка различных битностей (16-bit, 32-bit)
- Конвертация между форматами (WebM → PCM)

---

## 2. Backend модули

### 2.1. voice-sessions — Управление Voice API сессиями

**Назначение**: Создание и управление сессиями Voice API, взаимодействие с Voice Control сервером.

**Основные файлы**:
- `voice-sessions.service.js` — бизнес-логика
- `voice-sessions.routes.js` — REST API
- `voice-sessions.repo.js` — работа с БД
- `voice-sessions.validators.js` — валидация

**API Endpoints**:

```javascript
// Создание сессии
POST /api/voice-sessions
{
  "agentId": "psychologist",
  "metadata": { "source": "web" }
}

// Завершение сессии с summary
POST /api/voice-sessions/:id/end
{
  "reason": "user_hangup"
}

// Получение активных сессий
GET /api/voice-sessions/active

// Получение сессий пользователя
GET /api/users/:userId/voice-sessions
```

**Основные функции**:

```javascript
// Создание сессии через Voice Control API
async createVoiceSession(userId, agentId, metadata) {
  // Вызов Voice Control API
  const vcResponse = await fetch(`${VOICE_CONTROL_URL}/v1/voice/sessions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${VOICE_API_KEY}`
    },
    body: JSON.stringify({
      agent_id: agentId,
      metadata: {
        user_id: userId,
        ...metadata
      }
    })
  });

  const sessionData = await vcResponse.json();

  // Сохранение в локальной БД
  const session = await voiceSessionsRepo.create({
    userId,
    agentId,
    externalSessionId: sessionData.session_id,
    wsUrl: sessionData.ws_url,
    token: sessionData.token,
    expiresAt: sessionData.expires_at
  });

  return session;
}

// Завершение сессии и получение summary
async endVoiceSession(userId, sessionId, endReason) {
  const session = await voiceSessionsRepo.findByIdForUser(sessionId, userId);

  if (!session.externalSessionId) {
    // Локальное завершение
    await voiceSessionsRepo.endSession(sessionId, userId, {
      status: 'completed',
      endedAt: Date.now(),
      summary: '',
      endReason
    });
    return { sessionId, summary: '' };
  }

  // Вызов Voice Control для завершения
  const vcResponse = await fetch(
    `${VOICE_CONTROL_URL}/v1/voice/sessions/${session.externalSessionId}/end`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${VOICE_API_KEY}`
      },
      body: JSON.stringify({ reason: endReason })
    }
  );

  const vcData = await vcResponse.json();
  const summary = vcData.summary || '';

  // Сохранение в БД
  await voiceSessionsRepo.endSession(sessionId, userId, {
    status: 'completed',
    endedAt: Date.now(),
    summary,
    endReason
  });

  return { sessionId, summary };
}
```

**Ключевые особенности**:
- Интеграция с внешним Voice Control API
- Управление токенами и сроками действия
- Сохранение summary разговоров
- Валидация доступа пользователя

---

### 2.2. audioCalls — Управление аудио звонками

**Назначение**: Управление записями аудио звонков в базе данных.

**Основные функции**:

```javascript
// Создание записи звонка
async createAudioCall(userId, notes = null) {
  const callId = generateId();

  await audioCallsRepo.create({
    id: callId,
    userId,
    startedAt: Date.now(),
    duration: 0,
    status: 'active',
    notes
  });

  return { id: callId };
}

// Завершение звонка
async endAudioCall(callId, duration, notes = null) {
  await audioCallsRepo.update(callId, {
    endedAt: Date.now(),
    duration,
    status: 'completed',
    notes
  });

  return { id: callId, duration, notes };
}

// Получение истории звонков
async getUserAudioCalls(userId, limit = 10, offset = 0) {
  return await audioCallsRepo.findByUserId(userId, limit, offset);
}
```

**Схема БД**:

```sql
CREATE TABLE audio_calls (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  duration INTEGER NOT NULL,
  status TEXT DEFAULT 'completed',
  notes TEXT,
  created_at INTEGER NOT NULL
);
```

---

### 2.3. chat — Текстовый чат с ИИ

**Назначение**: Обработка текстовых сообщений пользователя и генерация ответов ИИ.

**Основные функции**:

```javascript
// Обработка сообщения пользователя
async processMessage(userId, message, callId = null, context = []) {
  // Получение профиля пользователя
  const profile = await profilesService.getUserProfile(userId);

  // Генерация ответа через LLM
  const response = await llmService.generateResponse({
    message,
    context,
    profile,
    callId
  });

  // Сохранение в историю чата
  await chatRepo.saveMessage({
    userId,
    message,
    response,
    callId,
    timestamp: Date.now()
  });

  // Обновление памяти разговора
  await memoryService.updateMemory(userId, message, response);

  return { response };
}
```

**API Endpoints**:

```javascript
POST /api/chat
{
  "message": "Привет, как дела?",
  "userId": "user123",
  "callId": "call456",
  "context": [...]
}
```

---

### 2.4. payments — Система оплаты

**Назначение**: Интеграция с платежными системами (YooKassa, ЮMoney).

**Основные функции**:

```javascript
// Создание платежа
async createPayment(userId, amount, description, metadata = {}) {
  const paymentId = generateId();

  // Создание платежа в YooKassa
  const yooPayment = await yooKassa.createPayment({
    amount: {
      value: amount.toString(),
      currency: 'RUB'
    },
    description,
    metadata: {
      userId,
      paymentId,
      ...metadata
    }
  });

  // Сохранение в БД
  await paymentsRepo.create({
    id: paymentId,
    userId,
    yooKassaId: yooPayment.id,
    amount,
    status: 'pending',
    description,
    metadata
  });

  return {
    paymentId,
    confirmationUrl: yooPayment.confirmation.confirmation_url
  };
}

// Webhook от YooKassa
async processWebhook(paymentId, status, metadata) {
  // Обновление статуса платежа
  await paymentsRepo.updateStatus(paymentId, status);

  // Активация подписки при успешной оплате
  if (status === 'succeeded' && metadata.subscriptionId) {
    await subscriptionsService.activate(metadata.subscriptionId);
  }
}
```

---

### 2.5. subscriptions — Управление подписками

**Назначение**: Управление тарифными планами и подписками пользователей.

**Основные функции**:

```javascript
// Создание подписки
async createSubscription(userId, planId, paymentMethod = 'card') {
  const plan = await plansRepo.findById(planId);

  const subscription = await subscriptionsRepo.create({
    userId,
    planId,
    status: 'pending',
    paymentMethod,
    startedAt: Date.now(),
    currentPeriodStart: Date.now(),
    currentPeriodEnd: Date.now() + plan.duration
  });

  // Создание платежа
  const payment = await paymentsService.createPayment(
    userId,
    plan.price,
    `Подписка на план "${plan.name}"`,
    { subscriptionId: subscription.id }
  );

  return { subscription, payment };
}

// Проверка активной подписки
async checkActiveSubscription(userId) {
  const subscription = await subscriptionsRepo.findActiveByUserId(userId);

  if (!subscription) {
    return { hasActive: false };
  }

  // Проверка истечения периода
  if (Date.now() > subscription.currentPeriodEnd) {
    await subscriptionsRepo.deactivate(subscription.id);
    return { hasActive: false };
  }

  return {
    hasActive: true,
    subscription,
    plan: await plansRepo.findById(subscription.planId)
  };
}
```

---

### 2.6. users — Управление пользователями

**Назначение**: Регистрация, аутентификация, управление профилями пользователей.

**Основные функции**:

```javascript
// Регистрация пользователя
async register(email, password, name) {
  // Проверка существующего пользователя
  const existing = await usersRepo.findByEmail(email);
  if (existing) {
    throw new Error('User already exists');
  }

  // Хэширование пароля
  const passwordHash = await bcrypt.hash(password, 12);

  // Создание пользователя
  const user = await usersRepo.create({
    email,
    passwordHash,
    name,
    createdAt: Date.now()
  });

  // Создание профиля
  await profilesService.createProfile(user.id, { name });

  // Создание сессии
  const session = await authService.createSession(user.id);

  return { user, session };
}

// Аутентификация
async login(email, password) {
  const user = await usersRepo.findByEmail(email);
  if (!user) {
    throw new Error('Invalid credentials');
  }

  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) {
    throw new Error('Invalid credentials');
  }

  const session = await authService.createSession(user.id);

  return { user, session };
}
```

---

## 3. База данных

### 3.1. Схема данных

**Основные таблицы**:

```sql
-- Пользователи
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  created_at INTEGER NOT NULL
);

-- Voice API сессии
CREATE TABLE voice_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  external_session_id TEXT,
  agent_id TEXT NOT NULL,
  ws_url TEXT,
  token TEXT,
  expires_at INTEGER,
  status TEXT DEFAULT 'active',
  started_at INTEGER,
  ended_at INTEGER,
  metadata TEXT,
  summary TEXT DEFAULT '',
  end_reason TEXT DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Аудио звонки
CREATE TABLE audio_calls (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  duration INTEGER NOT NULL,
  status TEXT DEFAULT 'completed',
  notes TEXT,
  created_at INTEGER NOT NULL
);

-- Чат сообщения
CREATE TABLE chat_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  call_id TEXT REFERENCES audio_calls(id),
  message TEXT NOT NULL,
  response TEXT NOT NULL,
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

-- Профили пользователей
CREATE TABLE user_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES users(id),
  profile_data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Платежи
CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  yookassa_id TEXT,
  amount REAL NOT NULL,
  status TEXT NOT NULL,
  description TEXT,
  metadata TEXT,
  created_at INTEGER NOT NULL
);

-- Подписки
CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  plan_id TEXT NOT NULL REFERENCES subscription_plans(id),
  status TEXT NOT NULL,
  payment_method TEXT DEFAULT 'card',
  started_at INTEGER NOT NULL,
  current_period_start INTEGER NOT NULL,
  current_period_end INTEGER NOT NULL,
  cancelled_at INTEGER,
  created_at INTEGER NOT NULL
);
```

---

## 4. Конфигурация и развертывание

### 4.1. Переменные окружения

```bash
# База данных
DATABASE_URL="file:./data/app.db"

# Voice API
VOICE_CONTROL_URL="http://localhost:8080"
VOICE_API_KEY="your-api-key"

# Аутентификация
JWT_SECRET="your-jwt-secret"
SESSION_SECRET="your-session-secret"

# Платежи
YOOKASSA_SHOP_ID="your-shop-id"
YOOKASSA_SECRET_KEY="your-secret-key"

# Приложение
NODE_ENV="production"
PORT=3000
```

### 4.2. Скрипты развертывания

```bash
# Установка зависимостей
npm install

# Инициализация БД
npm run db:init

# Запуск в режиме разработки
npm run dev

# Сборка для продакшена
npm run build
npm start

# Запуск тестов
npm test

# Деплой
npm run deploy
```

---

## 5. Тестирование

### 5.1. Unit тесты

```javascript
// Пример теста Voice API
describe('Voice Sessions Service', () => {
  test('should create voice session', async () => {
    const session = await voiceSessionsService.createVoiceSession(
      'user123',
      'psychologist',
      { source: 'web' }
    );

    expect(session).toHaveProperty('id');
    expect(session.agentId).toBe('psychologist');
  });
});
```

### 5.2. E2E тесты

```typescript
// Тест аудио звонка
test('audio call flow', async ({ page }) => {
  await page.goto('/auth');
  await loginUser(page);

  await page.click('[data-testid="start-call"]');
  await page.waitForSelector('[data-testid="call-active"]');

  // Имитация речи
  await page.click('[data-testid="speak-button"]');

  // Проверка ответа
  await expect(page.locator('[data-testid="ai-response"]')).toBeVisible();
});
```

---

## 6. Мониторинг и логирование

### 6.1. Структурированное логирование

```javascript
// Логирование в сервисах
logger.structuredLog('info', 'voice-sessions', 'Session created', null, {
  userId,
  sessionId,
  agentId
});

// Логирование ошибок
logger.structuredLog('error', 'payments', 'Payment failed', error, {
  userId,
  paymentId,
  amount
});
```

### 6.2. Метрики

```javascript
// Метрики производительности
metrics.recordTiming('voice_session_create', Date.now() - startTime);
metrics.incrementCounter('voice_sessions_created');

// Метрики бизнеса
metrics.incrementCounter('calls_started');
metrics.recordGauge('active_users', userCount);
```

---

## Заключение

Проект "Психолог" представляет собой полнофункциональное веб-приложение для психологической помощи с современными технологиями:

- **Voice API** для естественного общения с ИИ
- **LLM интеграция** для текстового чата
- **Платежная система** для монетизации
- **Масштабируемая архитектура** с микросервисами
- **Комплексное тестирование** и мониторинг

Код организован по модульному принципу с четким разделением ответственности между компонентами.