import { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

export interface VoiceSession {
  id: string;
  external_session_id: string;
  agent_id: string;
  ws_url: string;
  token: string;
  expires_at: string;
}

export type VoiceEventType =
  | 'status'
  | 'error'
  | 'partial'
  | 'final'
  | 'transcription'
  | 'llm_start'
  | 'llm_delta'
  | 'llm_end'
  | 'nlu_start'
  | 'tts_start'
  | 'tts_end'
  | 'tts_audio'
  | 'debug'
  | 'metric';

export interface VoiceEvent {
  type: VoiceEventType;
  text?: string;
  partial?: string;
  delta?: string;
  utterance_id?: number;
  mime?: string;

  session_id?: string;
  timestamp?: number;
}

// WAV utilities for proper audio playback
function readAscii4(buf: ArrayBuffer): string {
  return String.fromCharCode(...new Uint8Array(buf.slice(0, 4)));
}

// Safe error message normalization
function errorToString(err: unknown): string {
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;

  if (typeof err === 'object' && err !== null) {
    if ('message' in err && typeof (err as any).message === 'string') {
      return (err as any).message;
    }
    if ('error' in err && typeof (err as any).error === 'string') {
      return (err as any).error;
    }
    if ('error' in err && typeof (err as any).error === 'object' && (err as any).error?.message) {
      return (err as any).error.message;
    }
  }

  try {
    return JSON.stringify(err);
  } catch {
    return 'Unknown error';
  }
}

function tryExtractAud0(buf: ArrayBuffer): ArrayBuffer | null {
  const magic = readAscii4(buf);
  if (magic !== "AUD0") return null;

  const dv = new DataView(buf);
  // AUD0 header: 4 (magic) + 4 (uttId) + 2 (mimeId) + 4 (len) = 14 bytes
  const payloadLen = dv.getUint32(10, true);
  const headerLen = 14;

  if (buf.byteLength < headerLen + payloadLen) return null;
  return buf.slice(headerLen, headerLen + payloadLen);
}

function extractWavBytes(raw: ArrayBuffer): ArrayBuffer {
  const magic = readAscii4(raw);

  if (magic === "RIFF") return raw;

  const aud0 = tryExtractAud0(raw);
  if (aud0) return aud0;

  // если это не RIFF и не AUD0 — это НЕ WAV.
  const head = new Uint8Array(raw.slice(0, 16));
  console.warn("[VoiceAPI] Unknown binary header:", magic, head);
  throw new Error("WS audio is not a WAV (no RIFF/AUD0)");
}

function readWavSampleRate(buf: ArrayBuffer): number {
  const dv = new DataView(buf);
  // стандартный WAV: sampleRate по смещению 24
  return dv.getUint32(24, true);
}

async function toArrayBuffer(data: ArrayBuffer | Blob): Promise<ArrayBuffer> {
  if (data instanceof ArrayBuffer) return data;
  return await data.arrayBuffer();
}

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

  if (magic === 'RIFF') return raw;

  const aud0 = tryExtractAud0(raw);
  if (aud0) {
    // aud0 может быть WAV или PCM — проверяем
    const m2 = readAscii4(aud0);
    if (m2 === 'RIFF') return aud0;
    // если не RIFF — считаем PCM16LE
    if (aud0.byteLength % 2 === 0) return buildWavFromPcm16le(aud0, pcmFallbackSampleRate);
    throw new Error('AUD0 payload is neither RIFF nor PCM16LE');
  }

  // если это не RIFF и не AUD0 — попробуем PCM16LE
  if (raw.byteLength % 2 === 0) {
    console.warn('[VoiceAPI] Fallback: treating binary as PCM16LE');
    return buildWavFromPcm16le(raw, pcmFallbackSampleRate);
  }

  const head = new Uint8Array(raw.slice(0, 16));
  console.warn('[VoiceAPI] Unknown binary header:', magic, head);
  throw new Error('WS audio is not RIFF/AUD0/PCM16LE');
}

class WavPlayer {
  private ctx: AudioContext;
  private chain = Promise.resolve();

  constructor() {
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }

  async play(wavBytes: ArrayBuffer, onEnded?: () => void): Promise<void> {
    // очередь, чтобы не накладывалось
    this.chain = this.chain.then(async () => {
      console.log("[VoiceAPI] 🎵 Starting audio playback, AudioContext state:", this.ctx.state);

      if (this.ctx.state === "suspended") {
        console.log("[VoiceAPI] ⚠️ AudioContext suspended, trying to resume...");
        try {
          await this.ctx.resume();
          console.log("[VoiceAPI] ✅ AudioContext resumed, new state:", this.ctx.state);
        } catch (err) {
          console.error("[VoiceAPI] ❌ Failed to resume AudioContext:", err);
          throw err;
        }
      }

      // Проверяем состояние после resume
      if (this.ctx.state !== "running") {
        console.warn("[VoiceAPI] ⚠️ AudioContext not in running state:", this.ctx.state);
      }
      
      const copy = wavBytes.slice(0);
      console.log("[VoiceAPI] WAV sr =", readWavSampleRate(copy));
      console.log("[VoiceAPI] WAV size =", copy.byteLength, "bytes");

      try {
        const audioBuffer = await this.ctx.decodeAudioData(copy);
        console.log("[VoiceAPI] ✅ Audio decoded, duration:", audioBuffer.duration.toFixed(2), "seconds");
        
        const src = this.ctx.createBufferSource();
        src.buffer = audioBuffer;
        src.connect(this.ctx.destination);

        await new Promise<void>((resolve) => {
          src.onended = () => {
            console.log("[VoiceAPI] 🎵 Audio playback ended");
            resolve();
            onEnded?.();
          };
          console.log("[VoiceAPI] 🎵 Starting audio source...");
          src.start();
        });
        
        // Возвращаем source для возможности остановки извне
        return src;
      } catch (err) {
        console.error("[VoiceAPI] ❌ Audio decoding/playback error:", err);
        throw err;
      }
    });
    return this.chain;
  }
}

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
  sendAudio: (audioData: ArrayBuffer | ArrayBufferView) => void;

  // Обработчики событий
  onEvent?: (event: VoiceEvent) => void;
  onAudioData?: (audioBuffer: ArrayBuffer) => void;
}

export const useVoiceAPI = (): VoiceAPIHook => {
  const { user } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [currentSession, setCurrentSession] = useState<VoiceSession | null>(null);
  const [lastEvent, setLastEvent] = useState<VoiceEvent | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const wavPlayerRef = useRef<WavPlayer | null>(null);
  const serverSampleRateRef = useRef(16000);
  const expectedTtsMimeRef = useRef('audio/wav');
  
  // Состояние TTS playback
  const ttsActiveRef = useRef(false);
  const ttsPendingChunksRef = useRef(0);
  const ttsEndReceivedRef = useRef(false);
  const skipTTSRef = useRef(false);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);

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

  // Создание voice-сессии
  const createSession = useCallback(async (
    agentId: string,
    metadata: Record<string, any> = {}
  ): Promise<VoiceSession> => {
    if (!user) {
      throw new Error('User not authenticated');
    }

    let response;
    try {
      response = await fetch('/api/voice-sessions', {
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
    } catch (networkError: any) {
      // Обработка сетевых ошибок (до получения response)
      const networkErrorMessage = errorToString(networkError);
      console.error('[VoiceAPI] Network error before response:', networkErrorMessage);
      
      if (networkErrorMessage.includes('Failed to fetch') || networkErrorMessage.includes('NetworkError')) {
        throw new Error('Не удалось подключиться к серверу. Проверьте интернет-соединение.');
      } else if (networkErrorMessage.includes('timeout')) {
        throw new Error('Превышено время ожидания. Попробуйте позже.');
      } else {
        throw new Error(`Ошибка сети: ${networkErrorMessage}`);
      }
    }

    let payload;
    try {
      payload = await response.json();
    } catch (parseError) {
      // Если ответ не JSON, используем текст ответа
      const text = await response.text().catch(() => 'Unknown error');
      throw new Error(`Failed to create voice session: ${response.status} ${text}`);
    }

    if (!response.ok) {
      // Безопасная обработка ошибок с нормализацией
      let errorMessage = errorToString(payload) || 'Failed to create voice session';

      // Улучшаем сообщения для сетевых ошибок
      if (response.status === 500 && errorMessage.includes('connection')) {
        errorMessage = 'Voice API недоступен. Проверьте подключение к серверу.';
      } else if (response.status === 500 && errorMessage.includes('timeout')) {
        errorMessage = 'Превышено время ожидания ответа от Voice API. Проверьте сеть.';
      } else if (response.status === 500 && errorMessage.includes('ECONNREFUSED')) {
        errorMessage = 'Не удалось подключиться к Voice API. Сервер может быть недоступен.';
      }
      
      console.error('[VoiceAPI] Session creation failed:', {
        status: response.status,
        statusText: response.statusText,
        error: errorMessage,
        payload
      });
      
      throw new Error(errorMessage);
    }

    if (payload?.ok === false) {
      const errorMessage = payload?.error || payload?.message || 'Failed to create voice session';
      console.error('[VoiceAPI] Session creation failed (ok=false):', errorMessage);
      throw new Error(errorMessage);
    }

    // Нормализация: unwrap из {ok, data}
    const rawSession = payload?.data ?? payload;

    if (!rawSession) {
      throw new Error('Voice session payload is empty');
    }

    // Приведение к единому формату
    const session: VoiceSession = {
      id: rawSession.id,
      external_session_id: rawSession.external_session_id ?? rawSession.externalSessionId ?? rawSession.externalSessionID,
      agent_id: rawSession.agent_id ?? rawSession.agentId,
      ws_url: rawSession.ws_url ?? rawSession.wsUrl,
      token: rawSession.token,
      expires_at: rawSession.expires_at ?? rawSession.expiresAt,
    };

    // Жёсткая валидация
    if (!session.ws_url || !session.token) {
      console.error('[VoiceAPI] Bad session payload:', payload);
      throw new Error('Voice session has no ws_url/token');
    }

    console.log('[VoiceAPI] ✅ Created session:', session.id);
    setCurrentSession(session);
    return session;
  }, [user]);

  // Подключение к WebSocket
  const connect = useCallback(async (session: VoiceSession): Promise<void> => {
    if (isConnected || isConnecting) {
      return;
    }

    return new Promise<void>((resolve, reject) => {
      try {
        setIsConnecting(true);

        // Upstream WS (как вернул backend). НЕ режем path — это обязанность прокси/маршрутизатора.
        const upstreamWsUrl = session.ws_url;

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

        // Пробрасываем upstream и идентификаторы в прокси.
        // Важно: прокси обязан валидировать upstream по allowlist (см. ниже в backend правках).
        const localWsUrl =
          `${protocol}//${window.location.host}/voice-ws` +
          `?token=${encodeURIComponent(session.token)}` +
          `&upstream=${encodeURIComponent(upstreamWsUrl)}` +
          `&sid=${encodeURIComponent(session.external_session_id || session.id)}` +
          `&agent=${encodeURIComponent(session.agent_id)}`;

        console.log('[VoiceAPI] Connecting to WS proxy:', localWsUrl);
        console.log('[VoiceAPI] Upstream WS URL:', upstreamWsUrl);

        const ws = new WebSocket(localWsUrl);
        ws.binaryType = 'arraybuffer';
        wsRef.current = ws;

        const timeoutId = window.setTimeout(() => {
          if (ws.readyState !== WebSocket.OPEN) {
            console.error('[VoiceAPI] Connection timeout');
            try { ws.close(); } catch {}
            setIsConnecting(false);
            reject(new Error('Connection timeout'));
          }
        }, 10000);

        ws.onopen = () => {
          clearTimeout(timeoutId);
          console.log('[VoiceAPI] WS open');
          setIsConnected(true);
          setIsConnecting(false);

          // 🔍 ДИАГНОСТИКА: УБЕЖДАЕМСЯ ЧТО onopen ВЫПОЛНЯЕТСЯ
          console.log('[DEBUG] WS connected, sending config');
          console.log('[VoiceAPI] WS readyState:', ws.readyState);

          // Отправляем конфиг с СТРОГО 16000 sample_rate
          const cfg = { sample_rate: 16000, words: false };
          console.log('[VoiceAPI] WS open, sending config:', cfg);
          ws.send(JSON.stringify({ config: cfg }));

          // Ready watchdog: fail-fast если нет ready от upstream
          let gotReady = false;
          const readyTimer = window.setTimeout(() => {
            if (!gotReady) {
              console.error('[VoiceAPI] No READY from upstream, closing socket');
              try { ws.close(1011, 'No READY'); } catch {}
              eventHandlersRef.current.onEvent?.({
                type: 'error',
                text: 'Voice WS: upstream not responding (no READY)',
                timestamp: Date.now(),
              });
              setIsConnected(false);
              reject(new Error('No READY from upstream'));
            }
          }, 3000);

          // Сохраняем таймер для очистки в onmessage
          (ws as any)._readyTimer = readyTimer;
          (ws as any)._gotReady = false;

          // Диагностический ping (для теста)
          console.log('[VoiceAPI] Sending diagnostic ping');
          ws.send(JSON.stringify({ chat: 'ping' }));

          // Отправить событие подключения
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

        ws.onerror = (error) => {
          clearTimeout(timeoutId);
          console.error('[VoiceAPI] WS error:', error);
          setIsConnecting(false);
          reject(new Error('WebSocket error'));
        };

        ws.onmessage = async (message) => {
          try {
            // 1) БИНАРЬ
            if (message.data instanceof ArrayBuffer || message.data instanceof Blob) {
              // ⛔ ФИЛЬТР ACK: не проигрываем бинарь пока идёт ACK
              if (skipTTSRef.current) {
                console.log('[VoiceAPI] Skipping binary (ACK mode)');
                return;
              }

              console.log('[VoiceAPI] Received binary audio data');

              if (ttsActiveRef.current) {
                ttsPendingChunksRef.current += 1;
              }

              const raw = await toArrayBuffer(message.data as any);
              console.log('[VoiceAPI] bin magic =', readAscii4(raw));

              try {
                const wav = extractPlayableAudio(raw, serverSampleRateRef.current);
                console.log('[VoiceAPI] WAV sr =', readWavSampleRate(wav));
                
                // 🔴 ГАРАНТИРУЕМ ОДИН source: останавливаем предыдущий
                if (activeSourceRef.current) {
                  console.log('[VoiceAPI] Stopping previous audio source');
                  try {
                    activeSourceRef.current.stop();
                    activeSourceRef.current.disconnect();
                  } catch (e) {
                    console.warn('[VoiceAPI] Error stopping previous source:', e);
                  }
                  activeSourceRef.current = null;
                }
                
                await wavPlayerRef.current?.play(wav, () => {
                  // decrement pending chunks
                  ttsPendingChunksRef.current -= 1;
                  activeSourceRef.current = null;

                  // если tts_end уже был и это последний чанк — реально завершаем TTS
                  if (
                    ttsEndReceivedRef.current &&
                    ttsPendingChunksRef.current <= 0
                  ) {
                    ttsActiveRef.current = false;
                    console.log("[VoiceAPI] tts_end (real)");
                    eventHandlersRef.current.onEvent?.({
                      type: 'tts_end',
                      timestamp: Date.now(),
                    });
                  }
                });
              } catch (e) {
                console.error('[VoiceAPI] WS audio decode failed:', e);
              }
              return;
            }

            // 2) ТЕКСТОВОЕ
            const msg = JSON.parse(message.data);
            console.log('[VoiceAPI] Received message:', msg);

            // SERVER EVENTS (ready, config, etc)
            if (msg.event) {
              // Обработка ready события для watchdog
              if (msg.event === 'ready') {
                const readyTimer = (ws as any)._readyTimer;
                if (readyTimer) {
                  clearTimeout(readyTimer);
                  (ws as any)._gotReady = true;
                  console.log('[VoiceAPI] ✅ Got READY from upstream');
                }
              }

              if (msg.event === 'ready' || msg.event === 'reconfigured') {
                if (typeof msg.sample_rate === 'number') serverSampleRateRef.current = msg.sample_rate;
              }

              eventHandlersRef.current.onEvent?.({
                type: 'status',
                text: msg.event,
                timestamp: Date.now()
              });
              return;
            }

            // DIALOG EVENTS (partial, final, llm_*, tts_*)
            if (msg.type) {
              if (msg.type === 'tts_start') {
                // 🔴 ФИЛЬТР ACK: отмечаем что это ACK, не будем проигрывать бинарь
                skipTTSRef.current = msg.note === 'ack';
                if (skipTTSRef.current) {
                  console.log('[VoiceAPI] tts_start (ACK mode, binary will be skipped)');
                } else {
                  console.log('[VoiceAPI] tts_start (main TTS)');
                }
                
                ttsActiveRef.current = true;
                ttsEndReceivedRef.current = false;
                ttsPendingChunksRef.current = 0;
                eventHandlersRef.current.onEvent?.(msg);
                return;
              }

              if (msg.type === 'tts_end') {
                ttsEndReceivedRef.current = true;
                // 🔴 СБРОС skipTTS ТОЛЬКО ПО tts_end
                skipTTSRef.current = false;
                
                // если аудио уже всё проиграно — завершаем сразу
                if (ttsPendingChunksRef.current <= 0) {
                  ttsActiveRef.current = false;
                  eventHandlersRef.current.onEvent?.(msg);
                }
                return;
              }

              // нормализация: partial → text
              if (msg.type === 'partial' && msg.partial && !msg.text) msg.text = msg.partial;
              if (msg.type === 'final' && msg.text && typeof msg.text === 'string') {
                // ок
              }

              if (msg.type === 'tts_audio' && msg.mime) {
                expectedTtsMimeRef.current = msg.mime; // на будущее, если будете поддерживать не только wav
              }

              eventHandlersRef.current.onEvent?.(msg);
              return;
            }

            console.warn('[VoiceAPI] Unknown WS message', msg);
          } catch (error) {
            console.error('[VoiceAPI] Failed to parse message:', error);
          }
        };

      ws.onclose = (event) => {
        console.log('[VoiceAPI] Disconnected:', event.code, event.reason);
        setIsConnected(false);
        setIsConnecting(false);
        wsRef.current = null;

        // Отправить событие отключения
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

  // Отключение
  const disconnect = useCallback(() => {
    if (wsRef.current) {
      console.log('[VoiceAPI] Disconnecting...');
      wsRef.current.close();
      wsRef.current = null;
    }

    setIsConnected(false);
    setIsConnecting(false);
    setCurrentSession(null);

    // Сброс состояния TTS
    ttsActiveRef.current = false;
    ttsPendingChunksRef.current = 0;
    ttsEndReceivedRef.current = false;

    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }, []);

  // Отправка аудио данных
  const sendAudio = useCallback((audioData: ArrayBuffer | ArrayBufferView) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.warn('[VoiceAPI] WebSocket not connected, cannot send audio');
      return;
    }

    if (ttsActiveRef.current) {
      // во время TTS вообще не шлём PCM
      return;
    }

    try {
      // Диагностика уровня громкости для отладки пустого текста (закомментировано для чистоты логов)
      // Инструментальная проверка PCM в браузере
      if (audioData instanceof ArrayBuffer) {
        const int16 = new Int16Array(audioData);
        const slice = int16.slice(0, 30); // первые 30 отсчетов
        console.log("PCM FRAME FIRST SAMPLES:", slice);
      }

      wsRef.current.send(audioData);
      // console.log('[VoiceAPI] Sent audio data:', audioData.byteLength, 'bytes');
    } catch (error) {
      console.error('[VoiceAPI] Failed to send audio:', error);
    }
  }, []);

  // Очистка при размонтировании
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  // Проверка истечения токена и автоматическое переподключение
  useEffect(() => {
    if (!currentSession) return;

    const checkExpiration = async () => {
      const now = Date.now();
      const expiresAt = new Date(currentSession.expires_at).getTime();
      const timeUntilExpiration = expiresAt - now;

      if (timeUntilExpiration <= 60000 && timeUntilExpiration > 0) { // За минуту до истечения
        console.warn('[VoiceAPI] Token expires soon, preparing refresh');

        // Уведомляем о предстоящем обновлении
        const event: VoiceEvent = {
          type: 'status',
          text: 'Обновление токена...',
          session_id: currentSession.id,
          timestamp: Date.now()
        };
        eventHandlersRef.current.onEvent?.(event);

      } else if (timeUntilExpiration <= 0) { // Токен истек
        console.log('[VoiceAPI] Token expired, refreshing session');

        try {
          // Отключаемся от текущего соединения
          disconnect();

          // Создаем новую сессию с тем же агентом
          const newSession = await createSession(currentSession.agent_id, {
            reason: 'token_refresh',
            previous_session_id: currentSession.id
          });

          // Подключаемся к новой сессии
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

    const interval = setInterval(checkExpiration, 30000); // Проверка каждые 30 сек
    checkExpiration(); // Проверка сразу

    return () => clearInterval(interval);
  }, [currentSession, createSession, connect, disconnect]);

  return {
    isConnected,
    isConnecting,
    currentSession,
    lastEvent,
    createSession,
    connect,
    disconnect,
    sendAudio,
    set onEvent(handler: (event: VoiceEvent) => void) {
      eventHandlersRef.current.onEvent = handler;
    },
    set onAudioData(handler: (audioBuffer: ArrayBuffer) => void) {
      eventHandlersRef.current.onAudioData = handler;
    }
  };
}
