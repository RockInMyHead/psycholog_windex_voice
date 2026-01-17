# Психолог — Полная техническая документация

## О проекте

**Психолог** — это современное веб-приложение для психологической помощи, сочетающее передовые технологии ИИ с традиционными методами психологической поддержки. Проект включает аудио звонки с ИИ-психологом, текстовый чат, медитации, систему оплаты и управления пользователями.

### Технологический стек

#### Frontend
- **React 18** + **TypeScript** — основной фреймворк
- **Vite** — сборщик и dev server
- **Tailwind CSS** + **shadcn/ui** — стилизация
- **React Router** — маршрутизация
- **WebRTC API** — работа с микрофоном
- **Web Audio API** — обработка аудио

#### Backend
- **Node.js 18+** + **Express.js** — сервер
- **SQLite** + **Drizzle ORM** — база данных
- **JWT** — аутентификация
- **bcrypt** — хэширование паролей
- **Joi** — валидация данных

#### Внешние сервисы
- **Voice API** — аудио звонки с ИИ
- **OpenAI GPT** — текстовый чат
- **YooKassa** — платежная система
- **Redis** — кэширование (опционально)

#### Инструменты разработки
- **ESLint + Prettier** — качество кода
- **Playwright** — E2E тестирование
- **Vitest** — unit тестирование
- **Husky** — git hooks

---

## 1. Архитектура приложения

### Общая структура

```
psycholog/
├── src/                          # Frontend (React + TypeScript)
│   ├── components/               # UI компоненты
│   ├── pages/                    # Страницы приложения
│   ├── hooks/                    # React хуки
│   ├── services/                 # API сервисы
│   ├── utils/                    # Утилиты
│   ├── contexts/                 # React контексты
│   └── ...
├── server/                       # Backend (Node.js + Express)
│   ├── modules/                  # Бизнес-модули
│   ├── middlewares/              # Express middleware
│   ├── db/                       # База данных и схемы
│   └── ...
├── docs/                         # Документация
├── tests/                        # Тесты
└── ...
```

### Модульная архитектура

Проект разделен на независимые модули с четким разделением ответственности:

- **Frontend модули**: UI компоненты, хуки, сервисы
- **Backend модули**: API endpoints, бизнес-логика, репозитории
- **Shared**: типы, утилиты, константы

### База данных

Используется SQLite с Drizzle ORM для типобезопасных запросов:

```sql
-- Основные таблицы
users, voice_sessions, audio_calls, chat_messages,
payments, subscriptions, user_profiles, meditation_sessions
```

---

## 2. Frontend модули

### 2.1. AudioCall.tsx — Компонент аудио звонков

**Назначение**: Управление аудио звонками с ИИ-психологом через Voice API.

#### Состояние компонента

```typescript
interface AudioCallState {
  isCallActive: boolean;        // Идет ли звонок
  currentCallId: string | null; // ID звонка в БД
  callDuration: number;         // Длительность в секундах
  error: string | null;         // Текст ошибки
  markStatus: string;           // Статус для UI
}

// Рефы для синхронизации
const isCallActiveRef = useRef(false);
const isAssistantTTSActiveRef = useRef(false); // Защита от self-loop
const lastFinalUtteranceRef = useRef<string>("");
```

#### Основные функции

```typescript
// Управление состоянием звонка
const [isCallActive, setIsCallActive] = useState(false);
const [currentCallId, setCurrentCallId] = useState<string | null>(null);
const [callDuration, setCallDuration] = useState(0);
const [error, setError] = useState<string | null>(null);
const [markStatus, setMarkStatus] = useState('Готов к разговору');

// Инициализация зависимостей
const voiceAPI = useVoiceAPI();
const { processUserMessage, addToConversation } = useLLM({ userId: user?.id });
const audioCallApi = useMemo(() => ({ /* API методы */ }), []);
```

#### Обработка событий Voice API

```typescript
const handleVoiceAPIEvent = (event: VoiceEvent) => {
  switch (event.type) {
    case 'partial':
      // Игнорируем частичные транскрибации
      return;

    case 'final': {
      const text = (event.text || "").trim();
      if (!text) return;

      // Защита от дублей
      if (text === lastFinalUtteranceRef.current) return;
      lastFinalUtteranceRef.current = text;

      addToConversation('user', text);
      lastUserMessageRef.current = text;
      setMarkStatus(`Вы сказали: ${text}`);
      return;
    }

    case 'tts_start':
      isAssistantTTSActiveRef.current = true;
      setMarkStatus('Говорю');
      break;

    case 'tts_end':
      isAssistantTTSActiveRef.current = false;
      setMarkStatus('Слушаю');
      break;

    case 'status':
      if (event.text === 'ready') {
        setMarkStatus('Психолог готов к разговору');
      }
      break;

    case 'error':
      setError(`Voice API ошибка: ${event.text}`);
      break;
  }
};
```

#### Настройка аудио потока

```typescript
const startPCMStreaming = async () => {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      sampleRate: 16000,        // Требуется для Voice API
      channelCount: 1,          // Моно
      echoCancellation: true,   // Подавление эха
      noiseSuppression: true    // Шумоподавление
    }
  });

  // Инициализация PCM энкодера
  if (pcmEncoderRef.current) {
    await pcmEncoderRef.current.startRecording(
      stream,
      { sampleRate: 16000, channels: 1, bitsPerSample: 16 },
      (pcmData) => {
        // Анти-self-loop: не отправляем пока ассистент говорит
        if (isAssistantTTSActiveRef.current) return;

        voiceAPI.sendAudio(pcmData);
      }
    );
  }
};
```

#### Управление звонком

```typescript
const startCall = async () => {
  try {
    // Создание записи звонка в БД
    const call = await audioCallApi.createAudioCall(user!.id);
    setCurrentCallId(call.id);

    // Voice API сессия
    if (useVoiceAPIMode) {
      const session = await voiceAPI.createSession('psychologist');
      await voiceAPI.connect(session);
      voiceAPI.onEvent = handleVoiceAPIEvent;
      await startPCMStreaming();
    }

    setIsCallActive(true);
    isCallActiveRef.current = true;
    startCallTimer();
    setMarkStatus('Звонок начат');

  } catch (error) {
    setError('Не удалось начать звонок');
  }
};

const endCall = async () => {
  isCallActiveRef.current = false;
  setIsCallActive(false);
  setMarkStatus('Готов к разговору');

  stopCallTimer();

  let summary = '';
  if (useVoiceAPIMode) {
    summary = await finishVoiceSession();
    voiceAPI.disconnect();
  }

  // Сохранение с summary
  if (currentCallId) {
    await audioCallApi.endAudioCall(currentCallId, callDuration, summary);
  }

  setCurrentCallId(null);
  setCallDuration(0);
  lastFinalUtteranceRef.current = "";
};
```

### 2.2. useVoiceAPI.ts — Voice API хук

**Назначение**: Управление WebSocket соединением с Voice API сервером.

#### Интерфейсы

```typescript
interface VoiceAPIHook {
  isConnected: boolean;
  isConnecting: boolean;
  currentSession: VoiceSession | null;
  lastEvent: VoiceEvent | null;

  createSession: (agentId: string, metadata?: Record<string, any>) => Promise<VoiceSession>;
  connect: (session: VoiceSession) => Promise<void>;
  disconnect: () => void;
  sendAudio: (audioData: ArrayBuffer) => void;
}

interface VoiceSession {
  id: string;
  external_session_id: string;
  agent_id: string;
  ws_url: string;
  token: string;
  expires_at: string;
}

type VoiceEventType =
  | 'status' | 'error' | 'partial' | 'final' | 'transcription'
  | 'llm_start' | 'llm_delta' | 'llm_end' | 'nlu_start'
  | 'tts_start' | 'tts_end' | 'tts_audio' | 'debug' | 'metric';

interface VoiceEvent {
  type: VoiceEventType;
  text?: string;
  partial?: string;
  utterance_id?: number;
  session_id?: string;
  timestamp?: number;
}
```

#### Создание сессии

```typescript
const createSession = useCallback(async (agentId, metadata = {}) => {
  const response = await fetch('/api/voice-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ agentId, metadata })
  });

  const payload = await response.json();
  const rawSession = payload?.data ?? payload;

  // Валидация обязательных полей
  if (!rawSession.ws_url || !rawSession.token) {
    throw new Error('Voice session has no ws_url/token');
  }

  const session: VoiceSession = {
    id: rawSession.id,
    external_session_id: rawSession.external_session_id ?? rawSession.externalSessionId,
    agent_id: rawSession.agent_id ?? rawSession.agentId,
    ws_url: rawSession.ws_url ?? rawSession.wsUrl,
    token: rawSession.token,
    expires_at: rawSession.expires_at ?? rawSession.expiresAt,
  };

  setCurrentSession(session);
  return session;
}, [user]);
```

#### WebSocket соединение

```typescript
const connect = useCallback(async (session) => {
  if (isConnected || isConnecting) return;

  return new Promise<void>((resolve, reject) => {
    try {
      setIsConnecting(true);

      const wsUrl = `${session.ws_url}?token=${encodeURIComponent(session.token)}`;
      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;

      // Таймаут подключения
      const timeoutId = window.setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          ws.close();
          setIsConnecting(false);
          reject(new Error('Connection timeout'));
        }
      }, 10000);

      ws.onopen = () => {
        clearTimeout(timeoutId);
        setIsConnected(true);
        setIsConnecting(false);

        // Конфигурация Voice API
        const cfg = { sample_rate: 16000, words: false };
        ws.send(JSON.stringify({ config: cfg }));

        resolve();
      };

      // Обработка бинарных данных (WAV аудио)
      ws.onmessage = async (message) => {
        if (message.data instanceof ArrayBuffer) {
          const raw = await toArrayBuffer(message.data);
          const wav = extractPlayableAudio(raw, serverSampleRateRef.current);
          await wavPlayerRef.current?.play(wav);
          return;
        }

        // Обработка JSON событий
        const msg = JSON.parse(message.data);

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

      ws.onclose = (event) => {
        setIsConnected(false);
        setIsConnecting(false);
        // Уведомление о отключении
      };

    } catch (error) {
      setIsConnecting(false);
      reject(error);
    }
  });
}, [isConnected, isConnecting]);
```

#### Обработка бинарных данных

```typescript
// Универсальный парсер аудио
function extractPlayableAudio(raw: ArrayBuffer, pcmFallbackSampleRate: number): ArrayBuffer {
  const magic = readAscii4(raw);

  // Стандартный WAV
  if (magic === 'RIFF') return raw;

  // AUD0 протокол
  const aud0 = tryExtractAud0(raw);
  if (aud0) {
    const m2 = readAscii4(aud0);
    if (m2 === 'RIFF') return aud0;
    if (aud0.byteLength % 2 === 0) {
      return buildWavFromPcm16le(aud0, pcmFallbackSampleRate);
    }
  }

  // Raw PCM16LE fallback
  if (raw.byteLength % 2 === 0) {
    return buildWavFromPcm16le(raw, pcmFallbackSampleRate);
  }

  throw new Error('WS audio is not RIFF/AUD0/PCM16LE');
}

// Создание WAV из PCM
function buildWavFromPcm16le(pcm: ArrayBuffer, sampleRate = 16000, channels = 1): ArrayBuffer {
  const bitsPerSample = 16;
  const blockAlign = channels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;
  const dataSize = pcm.byteLength;

  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  new Uint8Array(out, 44).set(new Uint8Array(pcm));
  return out;
}
```

### 2.3. audioUtils.ts — Аудио утилиты

**Назначение**: Кодирование/декодирование аудио, ресэмплинг, конвертация форматов.

#### PCMEncoder — кодирование аудио потока

```typescript
export class PCMEncoder {
  private audioContext: AudioContext;
  private processor: ScriptProcessorNode | null = null;
  private stream: MediaStream | null = null;
  private silentGain: GainNode | null = null; // Убирает эхо
  private isRecording = false;

  constructor() {
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }

  getSampleRate(): number {
    return this.audioContext.sampleRate;
  }

  async startRecording(
    stream: MediaStream,
    config: PCMConfig,
    onData: (data: ArrayBuffer) => void
  ): Promise<void> {
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    const source = this.audioContext.createMediaStreamSource(stream);
    this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);

    // *** КЛЮЧЕВОЕ: Убираем эхо через silent gain ***
    this.silentGain = this.audioContext.createGain();
    this.silentGain.gain.value = 0; // Полная тишина

    this.processor.onaudioprocess = (event) => {
      if (!this.isRecording) return;

      const pcmData = this.convertToPCM(event.inputBuffer, config);
      onData(pcmData);
    };

    // *** КЛЮЧЕВОЕ: Подключение через silent gain ***
    source.connect(this.processor);
    this.processor.connect(this.silentGain);
    this.silentGain.connect(this.audioContext.destination);

    this.isRecording = true;
  }

  private convertToPCM(audioBuffer: AudioBuffer, config: PCMConfig): ArrayBuffer | null {
    const { sampleRate: targetSampleRate, channels, bitsPerSample } = config;
    const channelData = audioBuffer.getChannelData(0);

    // Ресэмплинг к 16kHz если необходимо
    if (audioBuffer.sampleRate !== targetSampleRate) {
      const ratio = targetSampleRate / audioBuffer.sampleRate;
      const originalLength = channelData.length;
      const finalLength = Math.floor(originalLength * ratio);
      const resampledData = new Float32Array(finalLength);

      // Линейная интерполяция
      for (let i = 0; i < finalLength; i++) {
        const originalIndex = i / ratio;
        const index = Math.floor(originalIndex);
        const fraction = originalIndex - index;

        if (index + 1 < originalLength) {
          resampledData[i] = channelData[index] * (1 - fraction) +
                           channelData[index + 1] * fraction;
        } else {
          resampledData[i] = channelData[index];
        }
      }

      console.log(`Resampled from ${audioBuffer.sampleRate}Hz to ${targetSampleRate}Hz`);
    }

    // Конвертация в PCM
    const arrayBuffer = new ArrayBuffer(finalLength * (bitsPerSample / 8));
    const view = new DataView(arrayBuffer);

    for (let i = 0; i < finalLength; i++) {
      const sample = Math.max(-1, Math.min(1, resampledData[i]));

      if (bitsPerSample === 16) {
        view.setInt16(i * 2, sample * 0x7FFF, true);
      } else if (bitsPerSample === 32) {
        view.setInt32(i * 4, sample * 0x7FFFFFFF, true);
      }
    }

    return arrayBuffer;
  }

  stopRecording(): void {
    this.isRecording = false;

    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }

    if (this.silentGain) {
      this.silentGain.disconnect();
      this.silentGain = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
  }

  dispose(): void {
    this.stopRecording();
    if (this.audioContext.state !== 'closed') {
      this.audioContext.close();
    }
  }
}
```

#### PCMDecoder — декодирование аудио

```typescript
export class PCMDecoder {
  private audioContext: AudioContext;

  constructor() {
    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }

  async decodePCM(
    pcmData: ArrayBuffer,
    config: PCMConfig = { sampleRate: 16000, channels: 1, bitsPerSample: 16 }
  ): Promise<AudioBuffer> {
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

  async playAudioBuffer(audioBuffer: AudioBuffer): Promise<void> {
    const source = this.audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.audioContext.destination);
    source.start();
  }

  dispose(): void {
    if (this.audioContext.state !== 'closed') {
      this.audioContext.close();
    }
  }
}
```

### 2.4. useLLM.ts — Хук для работы с ИИ

**Назначение**: Управление текстовым чатом с ИИ-психологом.

```typescript
export const useLLM = ({ userId, callId, onResponseGenerated, onError }) => {

  // Обработка пользовательского сообщения
  const processUserMessage = useCallback(async (message: string) => {
    try {
      addToConversation('user', message);

      // Получение профиля пользователя
      const profile = await profilesService.getUserProfile(userId);

      // Получение истории разговора
      const conversationHistory = await getConversationHistory(userId, callId, 10);

      // Генерация ответа через LLM
      const aiResponse = await llmService.generateResponse({
        message,
        context: conversationHistory,
        profile,
        callId,
        userId
      });

      addToConversation('assistant', aiResponse);

      // Обновление памяти разговора
      await updateConversationMemory(message, aiResponse, callId);

      onResponseGenerated?.(aiResponse);

    } catch (error) {
      onError?.(error);
    }
  }, [userId, callId]);

  // Управление памятью разговора
  const updateConversationMemory = useCallback(async (userMsg, aiResponse, callId) => {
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

---

## 3. Backend модули

### 3.1. voice-sessions — Управление Voice API сессиями

**Назначение**: Создание и управление сессиями Voice API, взаимодействие с Voice Control сервером.

#### Схема базы данных

```sql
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
```

#### API Endpoints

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

#### Основные функции

```javascript
// Создание сессии через Voice Control API
async createVoiceSession(userId, agentId, metadata) {
  const vcResponse = await this.callVoiceApiCreateSession(agentId, {
    user_id: userId,
    ...metadata
  });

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

  return session;
}

// Завершение с получением summary
async endVoiceSession(userId, sessionId, endReason) {
  const session = await voiceSessionsRepo.findByIdForUser(sessionId, userId);

  let summary = '';
  if (session.externalSessionId) {
    const vcData = await this.callVoiceControlEndSession(session.externalSessionId);
    summary = vcData.summary || '';
  }

  await voiceSessionsRepo.endSession(sessionId, userId, {
    status: 'completed',
    endedAt: Date.now(),
    summary,
    endReason
  });

  return { sessionId, summary };
}
```

### 3.2. audioCalls — Учет аудио звонков

**Назначение**: Учет и хранение записей аудио звонков в базе данных.

#### Схема базы данных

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

#### API Endpoints

```javascript
// Создание записи звонка
POST /api/audio-calls
{
  "userId": "user_abc123"
}

// Завершение звонка
PUT /api/audio-calls/:callId/end
{
  "duration": 245,
  "notes": "Обсудили проблемы со стрессом"
}

// История звонков
GET /api/users/:userId/audio-calls
```

#### Основные функции

```javascript
async createAudioCall(userId, notes = null) {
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

  logger.structuredLog('info', 'audio-calls', 'Audio call created', null, {
    callId: call.id,
    userId
  });

  return call;
}

async endAudioCall(callId, duration, notes = null) {
  const call = await audioCallsRepo.update(callId, {
    endedAt: Date.now(),
    duration,
    status: 'completed',
    notes
  });

  return call;
}
```

### 3.3. chat — Текстовый чат с ИИ

**Назначение**: Обработка текстовых сообщений и генерация ответов ИИ.

#### Схема базы данных

```sql
CREATE TABLE chat_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  call_id TEXT REFERENCES audio_calls(id),
  message TEXT NOT NULL,
  response TEXT NOT NULL,
  timestamp INTEGER NOT NULL
);

CREATE TABLE conversation_memory (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  user_message TEXT NOT NULL,
  ai_response TEXT NOT NULL,
  call_id TEXT REFERENCES audio_calls(id),
  timestamp INTEGER NOT NULL
);
```

#### API Endpoints

```javascript
// Отправка сообщения
POST /api/chat
{
  "message": "У меня проблемы со сном",
  "userId": "user123",
  "callId": "call456"
}

// История чата
GET /api/users/:userId/chat
```

#### Основные функции

```javascript
async processMessage(userId, message, callId = null, context = []) {
  // Получение профиля и истории
  const profile = await profilesService.getUserProfile(userId);
  const conversationHistory = await this.getConversationHistory(userId, callId, 10);

  // Генерация ответа через LLM
  const aiResponse = await llmService.generateResponse({
    message,
    context: [...conversationHistory, ...context],
    profile,
    callId
  });

  // Сохранение в БД
  const messageId = await chatRepo.saveMessage({
    userId,
    callId,
    message: message.trim(),
    response: aiResponse,
    timestamp: Date.now()
  });

  // Обновление памяти
  await memoryService.updateMemory(userId, message, aiResponse, callId);

  return { response: aiResponse, messageId };
}
```

### 3.4. payments — Система платежей

**Назначение**: Интеграция с платежными системами (YooKassa).

#### Схема базы данных

```sql
CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  yookassa_id TEXT UNIQUE,
  amount REAL NOT NULL,
  status TEXT NOT NULL,
  description TEXT,
  metadata TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE payment_webhooks (
  id TEXT PRIMARY KEY,
  payment_id TEXT REFERENCES payments(id),
  event_type TEXT NOT NULL,
  payload TEXT NOT NULL,
  processed_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
```

#### API Endpoints

```javascript
// Создание платежа
POST /api/payments
{
  "amount": 500,
  "description": "Подписка на месяц"
}

// Статус платежа
GET /api/payments/:paymentId

// История платежей
GET /api/users/:userId/payments
```

#### Основные функции

```javascript
async createPayment(userId, amount, description, metadata = {}) {
  // Создание платежа в YooKassa
  const yooPayment = await yooKassa.createPayment({
    amount: { value: amount.toString(), currency: 'RUB' },
    description,
    confirmation: { type: 'redirect', return_url: `${FRONTEND_URL}/payment/success` }
  });

  // Сохранение в БД
  const payment = await paymentsRepo.create({
    id: generateId(),
    userId,
    yookassaId: yooPayment.id,
    amount,
    status: 'pending',
    description,
    metadata: JSON.stringify(metadata)
  });

  return {
    paymentId: payment.id,
    confirmationUrl: yooPayment.confirmation.confirmation_url
  };
}

async processWebhook(eventType, paymentData) {
  const payment = await paymentsRepo.findByYookassaId(paymentData.object.id);

  if (paymentData.object.status === 'succeeded') {
    await paymentsRepo.updateStatus(payment.id, 'succeeded');
    await this.handleSuccessfulPayment(payment);
  }

  return { processed: true };
}
```

### 3.5. users — Управление пользователями

**Назначение**: Регистрация, аутентификация, управление профилями.

#### Схема базы данных

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  role TEXT DEFAULT 'user',
  status TEXT DEFAULT 'active',
  email_verified BOOLEAN DEFAULT FALSE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE user_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES users(id),
  profile_data TEXT NOT NULL,
  preferences TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE user_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  token TEXT UNIQUE NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
```

#### API Endpoints

```javascript
// Регистрация
POST /api/auth/register
{
  "email": "user@example.com",
  "password": "secure123",
  "name": "Иван Иванов"
}

// Вход
POST /api/auth/login
{
  "email": "user@example.com",
  "password": "secure123"
}

// Проверка сессии
GET /api/auth/session

// Профиль
GET /api/users/:userId/profile
PUT /api/users/:userId/profile
```

#### Основные функции

```javascript
async register(email, password, name) {
  // Проверка существующего пользователя
  const existing = await usersRepo.findByEmail(email);
  if (existing) throw new Error('User already exists');

  // Хэширование пароля
  const passwordHash = await bcrypt.hash(password, 12);

  // Создание пользователя
  const user = await usersRepo.create({
    id: generateId(),
    email: email.toLowerCase(),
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

async login(email, password) {
  const user = await usersRepo.findByEmail(email);
  if (!user) throw new Error('Invalid credentials');

  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) throw new Error('Invalid credentials');

  const session = await authService.createSession(user.id);
  return { user, session };
}
```

---

## 4. Установка и запуск

### Системные требования

- **Node.js** 18+
- **npm** или **yarn**
- **SQLite**

### Быстрая установка

```bash
# Клонирование
git clone <repository-url>
cd psycholog

# Установка зависимостей
npm install

# Переменные окружения
cp .env.example .env
# Редактируем .env

# Инициализация БД
npm run db:init

# Запуск
npm run dev
```

### Переменные окружения

```bash
# База данных
DATABASE_URL="file:./data/app.db"

# Voice API
VOICE_CONTROL_URL="http://localhost:8080"
VOICE_API_KEY="your-key"

# Аутентификация
JWT_SECRET="your-secret"
SESSION_SECRET="your-secret"

# Платежи
YOOKASSA_SHOP_ID="your-shop-id"
YOOKASSA_SECRET_KEY="your-secret"

# Приложение
NODE_ENV="development"
PORT=3000
FRONTEND_URL="http://localhost:5173"
```

### Основные команды

```bash
# Разработка
npm run dev              # Frontend + Backend
npm run dev:server       # Только backend
npm run dev:client       # Только frontend

# База данных
npm run db:init          # Инициализация
npm run db:generate      # Миграции
npm run db:push          # Применение

# Тестирование
npm test                 # Unit тесты
npm run test:e2e         # E2E тесты
npm run test:coverage    # С покрытием

# Качество кода
npm run lint             # Проверка стиля
npm run build            # Production сборка
```

---

## 5. Тестирование

### Структура тестов

```
tests/
├── unit/           # Unit тесты компонентов
│   ├── AudioCall.test.tsx
│   ├── useVoiceAPI.test.ts
│   └── audioUtils.test.ts
├── integration/    # API тесты
│   ├── voice-sessions.test.js
│   ├── payments.test.js
│   └── users.test.js
├── e2e/           # End-to-end тесты
│   ├── audio.spec.ts
│   ├── chat.spec.ts
│   ├── payments.spec.ts
│   └── auth.spec.ts
└── helpers/       # Тестовые утилиты
```

### Примеры тестов

#### Unit тест AudioCall

```typescript
describe('AudioCall', () => {
  test('should start call successfully', async () => {
    // Mock Voice API
    const mockSession = {
      id: 'sess123',
      ws_url: 'ws://example.com',
      token: 'token123'
    };

    voiceAPI.createSession.mockResolvedValue(mockSession);
    voiceAPI.connect.mockResolvedValue();

    // Render component
    render(<AudioCall />);

    // Click start call button
    fireEvent.click(screen.getByText('Позвонить психологу'));

    // Check status
    await waitFor(() => {
      expect(screen.getByText('Звонок начат')).toBeInTheDocument();
    });
  });
});
```

#### API тест voice-sessions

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

#### E2E тест аудио звонка

```typescript
test('complete audio call flow', async ({ page }) => {
  // Авторизация
  await page.goto('/auth');
  await loginUser(page, 'test@example.com', 'password');

  // Переход к звонку
  await page.click('[data-testid="audio-call-link"]');

  // Начало звонка
  await page.click('[data-testid="start-call"]');
  await page.waitForSelector('[data-testid="call-active"]');

  // Имитация речи (в реальном тесте нужно использовать микрофон mock)
  await page.click('[data-testid="speak-button"]');

  // Проверка ответа
  await expect(page.locator('[data-testid="ai-response"]')).toBeVisible();

  // Завершение звонка
  await page.click('[data-testid="end-call"]');
  await page.waitForSelector('[data-testid="call-ended"]');
});
```

---

## 6. Мониторинг и метрики

### Логирование

```javascript
// Структурированное логирование
logger.structuredLog('info', 'voice-sessions', 'Session created', null, {
  userId,
  sessionId,
  agentId,
  externalSessionId
});

// Логирование ошибок
logger.structuredLog('error', 'payments', 'Payment failed', error, {
  paymentId,
  userId,
  amount
});
```

### Метрики

```javascript
// Метрики производительности
metrics.incrementCounter('voice_sessions_created');
metrics.recordTiming('chat_response_time', Date.now() - startTime);
metrics.recordGauge('active_users', userCount);

// Метрики бизнеса
metrics.incrementCounter('calls_started');
metrics.incrementCounter('payments_succeeded');
metrics.recordGauge('total_revenue', revenue);
```

### Health checks

```javascript
// Health check endpoints
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

app.get('/health/database', async (req, res) => {
  try {
    await db.execute(sql`SELECT 1`);
    res.json({ status: 'ok' });
  } catch (error) {
    res.status(503).json({ status: 'error', message: error.message });
  }
});
```

---

## 7. Безопасность

### Аутентификация

- **JWT токены** с истечением
- **bcrypt** хэширование паролей (12 rounds)
- **Session management** с автоматическим очищением

### Авторизация

```javascript
// Middleware проверки доступа
const requireAuth = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token' });
  }
};
```

### Защита от атак

- **Rate limiting** (express-rate-limit)
- **Helmet** security headers
- **CORS** конфигурация
- **Input validation** через Joi
- **SQL injection** защита через Drizzle ORM

### Аудит

```javascript
// Логирование чувствительных операций
logger.security('Password changed', {
  userId,
  ipAddress: req.ip,
  userAgent: req.headers['user-agent']
});

logger.security('Payment processed', {
  paymentId,
  amount,
  userId
});
```

---

## 8. Производительность

### Оптимизации

1. **Кэширование** (Redis для частых запросов)
2. **Database indexing** для быстрого поиска
3. **Connection pooling** для внешних API
4. **Gzip compression** для ответов
5. **Lazy loading** React компонентов

### Database оптимизации

```sql
-- Индексы для производительности
CREATE INDEX CONCURRENTLY users_email_idx ON users(email);
CREATE INDEX CONCURRENTLY voice_sessions_user_id_idx ON voice_sessions(user_id);
CREATE INDEX CONCURRENTLY payments_user_id_idx ON payments(user_id);

-- Composite индексы
CREATE INDEX chat_messages_user_call_idx ON chat_messages(user_id, call_id);
CREATE INDEX audio_calls_user_status_idx ON audio_calls(user_id, status);
```

### API оптимизации

```javascript
// Пагинация для больших наборов данных
router.get('/users/:userId/audio-calls', async (req, res) => {
  const { limit = 20, offset = 0 } = req.query;

  const calls = await audioCallsService.getUserCalls(
    req.params.userId,
    Math.min(limit, 100), // Макс 100
    offset
  );

  res.json({ calls, hasMore: calls.length === limit });
});
```

---

## 9. Развертывание

### Production конфигурация

```bash
# Сборка
npm run build

# Запуск
NODE_ENV=production npm start

# Или через PM2
pm2 start ecosystem.config.js
```

### Docker

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

RUN npm run build

EXPOSE 3000
CMD ["npm", "start"]
```

### Nginx конфигурация

```nginx
server {
    listen 443 ssl;
    server_name psycholog.app;

    # SSL сертификаты
    ssl_certificate /etc/ssl/certs/psycholog.crt;
    ssl_certificate_key /etc/ssl/private/psycholog.key;

    # Frontend (статические файлы)
    location / {
        proxy_pass http://localhost:5173;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket для Voice API
    location /ws {
        proxy_pass http://voice-api-server;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

---

## 10. API Reference

### Voice API Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `ready` | Server → Client | Voice API готов к работе |
| `reconfigured` | Server → Client | Изменение конфигурации |
| `partial` | Server → Client | Частичная транскрибация |
| `final` | Server → Client | Финальная транскрибация |
| `tts_start` | Server → Client | Начало синтеза речи |
| `tts_end` | Server → Client | Окончание синтеза речи |
| `tts_audio` | Server → Client | Аудио данные для проигрывания |

### Error Codes

| Code | Description |
|------|-------------|
| `400` | Bad Request — неверные данные |
| `401` | Unauthorized — не авторизован |
| `403` | Forbidden — нет доступа |
| `404` | Not Found — ресурс не найден |
| `409` | Conflict — конфликт данных |
| `422` | Unprocessable Entity — валидация не пройдена |
| `429` | Too Many Requests — превышен лимит |
| `500` | Internal Server Error — ошибка сервера |
| `502` | Bad Gateway — проблема с внешним сервисом |
| `503` | Service Unavailable — сервис недоступен |

---

## Заключение

Проект "Психолог" представляет собой полнофункциональное веб-приложение для психологической помощи с современными технологиями:

- **Voice API** для естественного общения с ИИ
- **LLM интеграция** для текстового чата
- **Платежная система** для монетизации
- **Масштабируемая архитектура** с микросервисами
- **Комплексное тестирование** и мониторинг
- **Высокий уровень безопасности** и производительности

Код организован по модульному принципу с четким разделением ответственности между компонентами, что обеспечивает легкость сопровождения и расширения функциональности.