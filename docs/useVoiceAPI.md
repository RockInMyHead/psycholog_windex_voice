# useVoiceAPI.ts — Voice API хук

## Обзор

`useVoiceAPI` — React хук для управления WebSocket соединением с Voice API сервером. Обеспечивает полную интеграцию с голосовым ИИ, включая отправку аудио, получение ответов и управление состоянием соединения.

## Архитектура

```typescript
interface VoiceAPIHook {
  // Состояние соединения
  isConnected: boolean;
  isConnecting: boolean;
  currentSession: VoiceSession | null;
  lastEvent: VoiceEvent | null;

  // Методы управления
  createSession: (agentId: string, metadata?: Record<string, any>) => Promise<VoiceSession>;
  connect: (session: VoiceSession) => Promise<void>;
  disconnect: () => void;
  sendAudio: (audioData: ArrayBuffer) => void;

  // Обработчики событий
  onEvent?: (event: VoiceEvent) => void;
  onAudioData?: (audioBuffer: ArrayBuffer) => void;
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
  | 'status' | 'error' | 'partial' | 'final'
  | 'transcription' | 'llm_start' | 'llm_delta' | 'llm_end'
  | 'nlu_start' | 'tts_start' | 'tts_end' | 'tts_audio'
  | 'debug' | 'metric';

interface VoiceEvent {
  type: VoiceEventType;
  text?: string;
  partial?: string;
  delta?: string;
  utterance_id?: number;
  mime?: string;
  session_id?: string;
  timestamp?: number;
}
```

## Основные функции

### Инициализация хука

```typescript
export const useVoiceAPI = (): VoiceAPIHook => {
  const { user } = useAuth();

  // Состояние соединения
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [currentSession, setCurrentSession] = useState<VoiceSession | null>(null);
  const [lastEvent, setLastEvent] = useState<VoiceEvent | null>(null);

  // WebSocket и управление
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const wavPlayerRef = useRef<WavPlayer | null>(null);

  // Управление серверными параметрами
  const serverSampleRateRef = useRef(16000);
  const expectedTtsMimeRef = useRef('audio/wav');

  // Обработчики событий
  const eventHandlersRef = useRef<{
    onEvent?: (event: VoiceEvent) => void;
    onAudioData?: (audioBuffer: ArrayBuffer) => void;
  }>({});

  // Инициализация WavPlayer
  useEffect(() => {
    if (!wavPlayerRef.current) {
      wavPlayerRef.current = new WavPlayer();
    }
  }, []);
}
```

## Создание сессии

### createSession — получение билета для подключения

```typescript
const createSession = useCallback(async (
  agentId: string,
  metadata: Record<string, any> = {}
): Promise<VoiceSession> => {
  if (!user) {
    throw new Error('User not authenticated');
  }

  // Вызов backend API для создания сессии
  const response = await fetch('/api/voice-sessions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      agentId,
      metadata
    })
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload?.error || 'Failed to create voice session');
  }

  // Обработка ответа с учетом envelope {ok, data}
  const rawSession = payload?.data ?? payload;

  if (!rawSession) {
    throw new Error('Voice session payload is empty');
  }

  // Нормализация полей (snake_case ↔ camelCase)
  const session: VoiceSession = {
    id: rawSession.id,
    external_session_id: rawSession.external_session_id ?? rawSession.externalSessionId ?? rawSession.externalSessionID,
    agent_id: rawSession.agent_id ?? rawSession.agentId,
    ws_url: rawSession.ws_url ?? rawSession.wsUrl,
    token: rawSession.token,
    expires_at: rawSession.expires_at ?? rawSession.expiresAt,
  };

  // Строгая валидация обязательных полей
  if (!session.ws_url || !session.token) {
    console.error('[VoiceAPI] Bad session payload:', payload);
    throw new Error('Voice session has no ws_url/token');
  }

  console.log('[VoiceAPI] ✅ Created session:', session.id);
  setCurrentSession(session);
  return session;
}, [user]);
```

## WebSocket соединение

### connect — установка WebSocket соединения

```typescript
const connect = useCallback(async (session: VoiceSession): Promise<void> => {
  if (isConnected || isConnecting) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    try {
      setIsConnecting(true);

      // Формирование URL с токеном
      const wsUrl = `${session.ws_url}?token=${encodeURIComponent(session.token)}`;
      console.log('[VoiceAPI] Connecting to:', wsUrl);

      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer'; // Важно для бинарных данных
      wsRef.current = ws;

      // Таймаут подключения (10 секунд)
      const timeoutId = window.setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          console.error('[VoiceAPI] Connection timeout');
          try { ws.close(); } catch {}
          setIsConnecting(false);
          reject(new Error('Connection timeout'));
        }
      }, 10000);

      // Обработчик успешного подключения
      ws.onopen = () => {
        clearTimeout(timeoutId);
        console.log('[VoiceAPI] WS open');
        setIsConnected(true);
        setIsConnecting(false);

        // Отправка конфигурации (СТРОГО 16000 Hz)
        const cfg = { sample_rate: 16000, words: false };
        console.log('[VoiceAPI] WS open, sending config:', cfg);
        ws.send(JSON.stringify({ config: cfg }));

        // Уведомление о подключении
        const event: VoiceEvent = {
          type: 'status',
          text: 'connected',
          session_id: session.id,
          timestamp: Date.now()
        };
        setLastEvent(event);
        eventHandlersRef.current.onEvent?.(event);

        resolve();
      };

      // Обработчик ошибок
      ws.onerror = (error) => {
        clearTimeout(timeoutId);
        console.error('[VoiceAPI] WS error:', error);
        setIsConnecting(false);
        reject(new Error('WebSocket error'));
      };

      // Обработчик входящих сообщений
      ws.onmessage = async (message) => {
        try {
          // БИНАРНЫЕ ДАННЫЕ (аудио WAV)
          if (message.data instanceof ArrayBuffer || message.data instanceof Blob) {
            console.log('[VoiceAPI] Received binary audio data');

            const raw = await toArrayBuffer(message.data as any);
            console.log('[VoiceAPI] bin magic =', readAscii4(raw));

            try {
              const wav = extractPlayableAudio(raw, serverSampleRateRef.current);
              console.log('[VoiceAPI] WAV sr =', readWavSampleRate(wav));
              await wavPlayerRef.current?.play(wav);
            } catch (e) {
              console.error('[VoiceAPI] WS audio decode failed:', e);
            }
            return;
          }

          // ТЕКСТОВЫЕ СООБЩЕНИЯ (JSON)
          const msg = JSON.parse(message.data);
          console.log('[VoiceAPI] Received message:', msg);

          // СЕРВЕРНЫЕ СОБЫТИЯ
          if (msg.event) {
            if (msg.event === 'ready' || msg.event === 'reconfigured') {
              if (typeof msg.sample_rate === 'number') {
                serverSampleRateRef.current = msg.sample_rate;
              }
            }

            eventHandlersRef.current.onEvent?.({
              type: 'status',
              text: msg.event,
              timestamp: Date.now()
            });
            return;
          }

          // ДИАЛОГОВЫЕ СОБЫТИЯ
          if (msg.type) {
            // Нормализация partial → text
            if (msg.type === 'partial' && msg.partial && !msg.text) {
              msg.text = msg.partial;
            }

            if (msg.type === 'tts_audio' && msg.mime) {
              expectedTtsMimeRef.current = msg.mime;
            }

            eventHandlersRef.current.onEvent?.(msg);
            return;
          }

          console.warn('[VoiceAPI] Unknown WS message', msg);
        } catch (error) {
          console.error('[VoiceAPI] Failed to parse message:', error);
        }
      };

      // Обработчик отключения
      ws.onclose = (event) => {
        console.log('[VoiceAPI] Disconnected:', event.code, event.reason);
        setIsConnected(false);
        setIsConnecting(false);
        wsRef.current = null;

        const disconnectEvent: VoiceEvent = {
          type: 'status',
          text: 'disconnected',
          session_id: session.id,
          timestamp: Date.now()
        };
        setLastEvent(disconnectEvent);
        eventHandlersRef.current.onEvent?.(disconnectEvent);
      };

    } catch (error) {
      console.error('[VoiceAPI] Failed to connect:', error);
      setIsConnecting(false);
      reject(error);
    }
  });
}, [isConnected, isConnecting]);
```

## Отправка аудио данных

### sendAudio — потоковая передача PCM

```typescript
const sendAudio = useCallback((audioData: ArrayBuffer) => {
  if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
    console.warn('[VoiceAPI] WebSocket not connected, cannot send audio');
    return;
  }

  try {
    // Диагностика уровня громкости (закомментировано для чистоты логов)
    // const i16 = new Int16Array(audioData);
    // let sum = 0;
    // for (let i = 0; i < Math.min(i16.length, 1000); i++) {
    //   sum += Math.abs(i16[i]);
    // }
    // const avgAbs = sum / Math.min(i16.length, 1000);
    // console.log('[PCM] avgAbs:', avgAbs.toFixed(2), 'bytes:', audioData.byteLength);

    // Отправка бинарных данных
    wsRef.current.send(audioData);
    // console.log('[VoiceAPI] Sent audio data:', audioData.byteLength, 'bytes');
  } catch (error) {
    console.error('[VoiceAPI] Failed to send audio:', error);
  }
}, []);
```

## Управление соединением

### disconnect — корректное отключение

```typescript
const disconnect = useCallback(() => {
  if (wsRef.current) {
    console.log('[VoiceAPI] Disconnecting...');
    wsRef.current.close();
    wsRef.current = null;
  }

  setIsConnected(false);
  setIsConnecting(false);
  setCurrentSession(null);

  if (reconnectTimeoutRef.current) {
    clearTimeout(reconnectTimeoutRef.current);
    reconnectTimeoutRef.current = null;
  }
}, []);
```

## Автоматическое переподключение

### Управление токенами и сессиями

```typescript
useEffect(() => {
  if (!currentSession) return;

  const checkExpiration = async () => {
    const now = Date.now();
    const expiresAt = new Date(currentSession.expires_at).getTime();
    const timeUntilExpiration = expiresAt - now;

    // За минуту до истечения — уведомление
    if (timeUntilExpiration <= 60000 && timeUntilExpiration > 0) {
      console.warn('[VoiceAPI] Token expires soon, preparing refresh');

      const event: VoiceEvent = {
        type: 'status',
        text: 'Обновление токена...',
        session_id: currentSession.id,
        timestamp: Date.now()
      };
      eventHandlersRef.current.onEvent?.(event);
    }

    // Токен истек — автоматическое обновление
    else if (timeUntilExpiration <= 0) {
      console.log('[VoiceAPI] Token expired, refreshing session');

      try {
        disconnect();

        // Создание новой сессии с тем же агентом
        const newSession = await createSession(currentSession.agent_id, {
          reason: 'token_refresh',
          previous_session_id: currentSession.id
        });

        await connect(newSession);
        console.log('[VoiceAPI] Session refreshed successfully');

      } catch (error) {
        console.error('[VoiceAPI] Failed to refresh session:', error);

        const errorEvent: VoiceEvent = {
          type: 'error',
          text: 'Не удалось обновить сессию',
          session_id: currentSession.id,
          timestamp: Date.now()
        };
        eventHandlersRef.current.onEvent?.(errorEvent);
      }
    }
  };

  // Проверка каждые 30 секунд
  const interval = setInterval(checkExpiration, 30000);
  checkExpiration(); // Проверка сразу

  return () => clearInterval(interval);
}, [currentSession, createSession, connect, disconnect]);
```

## WavPlayer — воспроизведение аудио

### Класс для проигрывания WAV файлов

```typescript
class WavPlayer {
  private ctx: AudioContext;
  private chain = Promise.resolve();

  constructor() {
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }

  async play(wavBytes: ArrayBuffer): Promise<void> {
    // Очередь для предотвращения наложения
    this.chain = this.chain.then(async () => {
      if (this.ctx.state === "suspended") await this.ctx.resume();

      const copy = wavBytes.slice(0);
      console.log("[VoiceAPI] WAV sr =", readWavSampleRate(copy));

      // Декодирование через Web Audio API
      const audioBuffer = await this.ctx.decodeAudioData(copy);
      const src = this.ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(this.ctx.destination);

      // Ожидание окончания проигрывания
      await new Promise<void>((resolve) => {
        src.onended = () => resolve();
        src.start();
      });
    });
  }
}
```

## Обработка бинарных данных

### extractPlayableAudio — универсальный парсер аудио

```typescript
async function toArrayBuffer(data: ArrayBuffer | Blob): Promise<ArrayBuffer> {
  if (data instanceof ArrayBuffer) return data;
  return await data.arrayBuffer();
}

function buildWavFromPcm16le(pcm: ArrayBuffer, sampleRate = 16000, channels = 1): ArrayBuffer {
  // Создание WAV заголовка для raw PCM данных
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
  view.setUint32(16, 16, true);           // PCM
  view.setUint16(20, 1, true);            // audio format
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

function extractPlayableAudio(raw: ArrayBuffer, pcmFallbackSampleRate: number): ArrayBuffer {
  const magic = readAscii4(raw);

  // Стандартный WAV
  if (magic === 'RIFF') return raw;

  // AUD0 протокол (кастомный)
  const aud0 = tryExtractAud0(raw);
  if (aud0) {
    const m2 = readAscii4(aud0);
    if (m2 === 'RIFF') return aud0;
    // Если не RIFF — считаем PCM16LE
    if (aud0.byteLength % 2 === 0) {
      return buildWavFromPcm16le(aud0, pcmFallbackSampleRate);
    }
    throw new Error('AUD0 payload is neither RIFF nor PCM16LE');
  }

  // Raw PCM16LE fallback
  if (raw.byteLength % 2 === 0) {
    console.warn('[VoiceAPI] Fallback: treating binary as PCM16LE');
    return buildWavFromPcm16le(raw, pcmFallbackSampleRate);
  }

  const head = new Uint8Array(raw.slice(0, 16));
  console.warn('[VoiceAPI] Unknown binary header:', magic, head);
  throw new Error('WS audio is not RIFF/AUD0/PCM16LE');
}
```

## API использования

### Базовое использование

```typescript
const voiceAPI = useVoiceAPI();

// Создание сессии
const session = await voiceAPI.createSession('psychologist', {
  source: 'web'
});

// Подключение
await voiceAPI.connect(session);

// Обработка событий
voiceAPI.onEvent = (event) => {
  switch (event.type) {
    case 'final':
      console.log('Пользователь сказал:', event.text);
      break;
    case 'tts_start':
      console.log('Ассистент начал говорить');
      break;
    case 'status':
      if (event.text === 'ready') {
        console.log('Готов к разговору');
      }
      break;
  }
};

// Отправка аудио (обычно через PCMEncoder)
voiceAPI.sendAudio(pcmData);

// Отключение
voiceAPI.disconnect();
```

## Ключевые особенности

### 1. **Универсальная обработка аудио**
- Поддержка RIFF WAV, AUD0 протокол, raw PCM16LE
- Автоматическое создание WAV заголовков
- Fallback механизмы для неизвестных форматов

### 2. **Надежное соединение**
- Таймауты подключения и переподключения
- Автоматическое обновление токенов
- Graceful error handling

### 3. **Потоковая архитектура**
- Очереди для предотвращения наложения аудио
- Асинхронная обработка событий
- Буферизация для плавного воспроизведения

### 4. **Интеграция с React**
- Полная интеграция с React hooks
- Синхронизация состояния
- Cleanup при размонтировании

### 5. **Безопасность**
- Валидация сессий и токенов
- Проверка аутентификации пользователя
- Защита от XSS через encodeURIComponent

## Зависимости

- `useAuth()` — для получения данных пользователя
- `WavPlayer` — для воспроизведения аудио
- `extractPlayableAudio` — для парсинга бинарных данных
- Web Audio API — для декодирования и проигрывания

Этот хук является центральным компонентом Voice API интеграции, обеспечивая надежное и эффективное голосовое общение с ИИ.