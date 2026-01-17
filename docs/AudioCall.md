# AudioCall.tsx — Модуль аудио звонков

## Обзор

`AudioCall.tsx` — основной компонент для управления аудио звонками с ИИ-психологом. Поддерживает два режима работы: legacy (MediaRecorder) и современный Voice API (WebSocket).

## Архитектура

```typescript
interface AudioCallProps {
  // Пропсы не требуются, компонент использует контексты
}

interface AudioCallState {
  isCallActive: boolean;
  currentCallId: string | null;
  callDuration: number;
  error: string | null;
  markStatus: string;
}
```

## Основные функции

### Управление состоянием звонка

```typescript
// Состояние компонента
const [isCallActive, setIsCallActive] = useState(false);
const [currentCallId, setCurrentCallId] = useState<string | null>(null);
const [callDuration, setCallDuration] = useState(0);
const [error, setError] = useState<string | null>(null);
const [markStatus, setMarkStatus] = useState('Готов к разговору');

// Рефы для синхронизации
const isCallActiveRef = useRef(false);
const isAssistantTTSActiveRef = useRef(false);
const lastFinalUtteranceRef = useRef<string>("");
```

### Инициализация зависимостей

```typescript
// Voice API хук
const voiceAPI = useVoiceAPI();

// LLM хук
const {
  processUserMessage,
  addToConversation,
  isProcessing: isAIProcessing
} = useLLM({
  userId: user?.id,
  callId: currentCallId,
  onResponseGenerated: async (text) => {
    // В VoiceAPI режиме LLM отключен
    if (useVoiceAPIMode) return;

    await updateConversationMemory(lastUserMessageRef.current, text);
    lastUserMessageRef.current = "";
    await speak(text);
  },
  onError: (err) => setError(err)
});

// Аудио API
const audioCallApi = useMemo(() => ({
  createAudioCall: (userId: string) =>
    apiCall('/audio-calls', { method: 'POST', body: JSON.stringify({ userId }) }),
  endAudioCall: (callId: string, duration: number, notes?: string) =>
    apiCall(`/audio-calls/${callId}/end`, {
      method: 'PUT',
      body: JSON.stringify({ duration, notes })
    })
}), []);
```

## Voice API интеграция

### Обработка событий от Voice API

```typescript
const handleVoiceAPIEvent = (event: VoiceEvent) => {
  console.log('[VoiceAPI] Event:', event.type, event.text || '');

  switch (event.type) {
    case 'partial':
      // Игнорируем частичные транскрибации для предотвращения дублей
      return;

    case 'final': {
      const text = (event.text || "").trim();
      if (!text) return;

      // Защита от дублей одинаковых сообщений
      if (text === lastFinalUtteranceRef.current) return;
      lastFinalUtteranceRef.current = text;

      // Добавляем в разговор и обновляем UI
      addToConversation('user', text);
      lastUserMessageRef.current = text;
      setMarkStatus(`Вы сказали: ${text}`);
      return;
    }

    case 'tts_start':
      // Блокируем отправку PCM во время ответа ассистента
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
      } else if (event.text === 'connected') {
        setMarkStatus('Соединение установлено');
      } else if (event.text === 'disconnected') {
        setMarkStatus('Соединение разорвано');
      }
      break;

    case 'error':
      setError(`Voice API ошибка: ${event.text}`);
      break;
  }
};
```

### Создание и завершение сессии

```typescript
// Завершение Voice API сессии с получением summary
const finishVoiceSession = async (): Promise<string> => {
  const s = voiceAPI.currentSession;
  if (!s?.id) return '';

  const res = await fetch(`/api/voice-sessions/${encodeURIComponent(s.id)}/end`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ reason: 'user_hangup' }),
  });

  const payload = await res.json();
  const summary = payload?.data?.summary;

  return summary || '';
};
```

## PCM аудио поток

### Настройка аудио потока

```typescript
const startPCMStreaming = async () => {
  try {
    // Запрос доступа к микрофону
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: 16000,  // Требуется для Voice API
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true
      }
    });

    // Инициализация PCM энкодера
    if (pcmEncoderRef.current) {
      await pcmEncoderRef.current.startRecording(
        stream,
        { sampleRate: 16000, channels: 1, bitsPerSample: 16 },
        (pcmData) => {
          // Анти-self-loop: не отправляем PCM пока ассистент говорит
          if (isAssistantTTSActiveRef.current) return;

          voiceAPI.sendAudio(pcmData);
        }
      );
    }

  } catch (error: any) {
    console.error('[VoiceAPI] PCM streaming failed:', error.message);
    throw error;
  }
};
```

## Управление звонком

### Начало звонка

```typescript
const startCall = async () => {
  try {
    // Создание записи звонка в БД
    const call = await audioCallApi.createAudioCall(user!.id);
    setCurrentCallId(call.id);

    // Инициализация Voice API
    if (useVoiceAPIMode) {
      const session = await voiceAPI.createSession('psychologist');
      await voiceAPI.connect(session);
      voiceAPI.onEvent = handleVoiceAPIEvent;
      await startPCMStreaming();
    }

    // Запуск таймера
    setIsCallActive(true);
    isCallActiveRef.current = true;
    startCallTimer();

    setMarkStatus('Звонок начат');

  } catch (error) {
    setError('Не удалось начать звонок');
    console.error('Start call error:', error);
  }
};
```

### Завершение звонка

```typescript
const endCall = async () => {
  console.log('[AudioCall] Завершение звонка');

  // Синхронизация состояния
  isCallActiveRef.current = false;
  setIsCallActive(false);
  setMarkStatus('Готов к разговору');

  // Остановка таймера
  stopCallTimer();

  let summary = '';

  // Voice API cleanup
  if (useVoiceAPIMode) {
    console.log('[VoiceAPI] Очистка сессии...');
    summary = await finishVoiceSession();
    voiceAPI.disconnect();

    // Очистка аудио компонентов
    if (pcmEncoderRef.current) {
      pcmEncoderRef.current.dispose();
      pcmEncoderRef.current = null;
    }

    if (pcmDecoderRef.current) {
      pcmDecoderRef.current.dispose();
      pcmDecoderRef.current = null;
    }
  }

  // Сохранение звонка в БД с summary
  if (currentCallId) {
    try {
      await audioCallApi.endAudioCall(currentCallId, callDuration, summary || undefined);
      console.log('[AudioCall] Звонок сохранен с summary:', summary);
    } catch (error) {
      console.error('[AudioCall] Ошибка сохранения звонка:', error);
    }
  }

  // Очистка состояния
  setCurrentCallId(null);
  setCallDuration(0);
  lastFinalUtteranceRef.current = "";
};
```

## Таймер звонка

```typescript
const startCallTimer = () => {
  callTimerRef.current = window.setInterval(() => {
    setCallDuration(prev => prev + 1);
  }, 1000);
};

const stopCallTimer = () => {
  if (callTimerRef.current) {
    clearInterval(callTimerRef.current);
    callTimerRef.current = null;
  }
};
```

## UI компоненты

### Основной интерфейс

```tsx
return (
  <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
    {/* Шапка */}
    <Header />

    {/* Основной контент */}
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">

        {/* Статус */}
        <div className="text-center mb-8">
          <div className="text-2xl font-bold text-gray-800 mb-2">
            {markStatus}
          </div>
          <div className="text-lg text-gray-600">
            {isCallActive ? formatDuration(callDuration) : 'Нажмите "Позвонить"'}
          </div>
        </div>

        {/* Кнопка звонка */}
        <div className="text-center mb-8">
          <Button
            onClick={isCallActive ? endCall : startCall}
            size="lg"
            className={`px-8 py-4 text-lg font-semibold ${
              isCallActive
                ? 'bg-red-500 hover:bg-red-600'
                : 'bg-green-500 hover:bg-green-600'
            }`}
          >
            {isCallActive ? 'Завершить звонок' : 'Позвонить психологу'}
          </Button>
        </div>

        {/* История разговора */}
        <ConversationHistory />

        {/* Ошибки */}
        {error && (
          <Alert variant="destructive" className="mt-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  </div>
);
```

## Защита от ошибок

### Graceful degradation

```typescript
// Очистка при размонтировании
useEffect(() => {
  return () => {
    if (isCallActive) {
      endCall();
    }
  };
}, []);

// Обработка ошибок микрофона
const handleMicError = (error: any) => {
  console.error('Microphone access error:', error);

  if (error.name === 'NotAllowedError') {
    setError('Необходимо разрешить доступ к микрофону');
  } else if (error.name === 'NotFoundError') {
    setError('Микрофон не найден');
  } else {
    setError('Ошибка доступа к микрофону');
  }
};
```

## Ключевые особенности

### 1. **Защита от self-loop**
- PCM поток блокируется во время TTS ассистента
- Предотвращает эхо и самовозбуждение

### 2. **Turn-based диалог**
- Только `final` транскрибации добавляются в разговор
- Защита от дублей одинаковых сообщений

### 3. **Два режима работы**
- Legacy: MediaRecorder + внешний TTS API
- Voice API: WebSocket + встроенный TTS

### 4. **Сохранение summary**
- Summary разговора сохраняется в audio_calls.notes
- Интеграция с voice_sessions.summary

### 5. **Graceful error handling**
- Fallback на текстовый режим при проблемах с аудио
- Подробное логирование для отладки

## API зависимости

- `useVoiceAPI()` — WebSocket соединение с Voice API
- `useLLM()` — текстовый чат с ИИ
- `useAuth()` — аутентификация пользователя
- `audioCallApi` — управление записями звонков

## Состояние компонента

```typescript
// Активное состояние
isCallActive: boolean        // Идет ли звонок
currentCallId: string | null // ID текущего звонка в БД
callDuration: number         // Длительность в секундах

// UI состояние
markStatus: string           // Статус для отображения
error: string | null         // Текст ошибки

// Синхронизация
isCallActiveRef: boolean     // Реф для коллбеков
isAssistantTTSActiveRef: boolean // Флаг активности TTS
lastFinalUtteranceRef: string   // Защита от дублей
```

Этот компонент является сердцем приложения, обеспечивая естественное голосовое общение с ИИ-психологом.