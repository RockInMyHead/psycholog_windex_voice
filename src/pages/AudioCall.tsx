import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Phone, PhoneOff, Mic, MicOff, Square, Bug, X } from "lucide-react";
import Navigation from "@/components/Navigation";
import { userApi, audioCallApi, walletApi, subscriptionApi } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";

// Hooks
import { useTTS } from "@/hooks/useTTS";
import { useLLM } from "@/hooks/useLLM";
import { useTranscription } from "@/hooks/useTranscription";
import { useVoiceAPI, VoiceEvent } from "@/hooks/useVoiceAPI";

// Utils
import { PCMEncoder, PCMDecoder } from "@/utils/audioUtils";

interface User {
  id: string;
  name: string;
  email: string;
}

// Debug Logs Component - технический формат как в dev tools
const DebugLogs = ({ logs, isVisible, onToggle, onClear, onCopy }: {
  logs: string[];
  isVisible: boolean;
  onToggle: () => void;
  onClear: () => void;
  onCopy: () => void;
}) => {
  if (!isVisible) return null;

  const getLogLevel = (log: string) => {
    if (log.includes('❌') || log.includes('Error') || log.includes('Failed')) return 'error';
    if (log.includes('⚠️') || log.includes('Warning')) return 'warning';
    if (log.includes('✅') || log.includes('Success')) return 'success';
    if (log.includes('🎤') || log.includes('🎭')) return 'info';
    return 'log';
  };

  const getLogLevelColor = (level: string) => {
    switch (level) {
      case 'error': return 'text-red-400';
      case 'warning': return 'text-yellow-400';
      case 'success': return 'text-green-400';
      case 'info': return 'text-blue-400';
      default: return 'text-gray-300';
    }
  };

  const getLogLevelIcon = (level: string) => {
    switch (level) {
      case 'error': return '🔴';
      case 'warning': return '🟡';
      case 'success': return '🟢';
      case 'info': return '🔵';
      default: return '⚪';
    }
  };

  return (
    <div className="fixed bottom-4 right-4 left-4 md:left-auto md:right-4 w-auto md:w-[600px] max-h-[70vh] md:max-h-[500px] bg-black/95 text-gray-300 font-mono text-xs rounded-lg border border-gray-600 overflow-hidden z-50 shadow-2xl">
      <div className="flex items-center justify-between p-2 bg-gray-800 border-b border-gray-600">
        <span className="flex items-center gap-2 text-white font-semibold text-sm">
          <Bug className="w-4 h-4" />
          Console
        </span>
        <div className="flex gap-1">
          <Button
            onClick={onCopy}
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-xs text-gray-400 hover:text-white hover:bg-gray-700"
          >
            Copy
          </Button>
          <Button
            onClick={onClear}
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-xs text-gray-400 hover:text-white hover:bg-gray-700"
          >
            Clear
          </Button>
          <Button
            onClick={onToggle}
            size="sm"
            variant="ghost"
            className="h-6 w-6 p-0 text-gray-400 hover:text-white hover:bg-gray-700"
          >
            <X className="w-3 h-3" />
          </Button>
        </div>
      </div>

      <div className="p-2 max-h-[calc(70vh-60px)] md:max-h-[440px] overflow-y-auto">
        {logs.length === 0 ? (
          <div className="text-gray-500 italic py-4 text-center">
            Console was cleared
          </div>
        ) : (
          <div className="space-y-0.5">
            {logs.slice(-100).map((log, index) => {
              const level = getLogLevel(log);
              const levelColor = getLogLevelColor(level);
              const levelIcon = getLogLevelIcon(level);

              return (
                <div key={index} className="group hover:bg-gray-800/30 px-1 py-0.5 rounded transition-colors">
                  <div className="flex items-start gap-2">
                    <span className="text-gray-500 text-[10px] mt-0.5 opacity-60">
                      {new Date().toLocaleTimeString()}
                    </span>
                    <span className="text-[10px] mt-0.5 opacity-60">{levelIcon}</span>
                    <span className={`flex-1 break-all ${levelColor} text-xs leading-tight`}>
                      {log}
                    </span>
                  </div>
                </div>
              );
            })}
            </div>
        )}
      </div>
    </div>
  );
};

const AudioCall = () => {
  const { user: authUser } = useAuth();
  const navigate = useNavigate();
  
  // UI State
  const [isCallActive, setIsCallActive] = useState(false);
  const [isInitializingCall, setIsInitializingCall] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [callDuration, setCallDuration] = useState(0);
  const isCallActiveRef = useRef(false);
  const isAssistantTTSActiveRef = useRef(false);
  const lastUserMessageRef = useRef<string>("");
  const lastFinalUtteranceRef = useRef<string>("");

  // Debug Logs State
  const [debugLogs, setDebugLogs] = useState<string[]>([]);
  const [showDebugLogs, setShowDebugLogs] = useState(false);
  
  // Data State
  const [user, setUser] = useState<User | null>(null);
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  
  // Audio/Video State
  const [isMuted, setIsMuted] = useState(false);
  const [markStatus, setMarkStatus] = useState<string>('Готов к разговору');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const callTimerRef = useRef<number | null>(null);

  // Voice API State (новый режим работы)
  const [useVoiceAPIMode, setUseVoiceAPIMode] = useState(true); // По умолчанию используем новый Voice API
  const voiceAPI = useVoiceAPI();
  const pcmEncoderRef = useRef<PCMEncoder | null>(null);
  const pcmDecoderRef = useRef<PCMDecoder | null>(null);

  // External TTS API (`/voice-ask`) recording state
  const [isExternalRecording, setIsExternalRecording] = useState(false);
  const [isExternalProcessing, setIsExternalProcessing] = useState(false);
  const externalRecorderRef = useRef<MediaRecorder | null>(null);
  const externalChunksRef = useRef<Blob[]>([]);

  // Debug logging functions
  const addDebugLog = useCallback((message: string) => {
    console.log(message); // Keep console logging
    setDebugLogs(prev => [...prev, message]);
  }, []);

  const clearDebugLogs = useCallback(() => {
    setDebugLogs([]);
  }, []);

  const toggleDebugLogs = useCallback(() => {
    setShowDebugLogs(prev => !prev);
  }, []);

  const copyDebugLogs = useCallback(() => {
    const text = debugLogs.join('\n');
    if (!text) return;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
        addDebugLog('[Debug] Logs copied to clipboard');
      } else {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        addDebugLog('[Debug] Logs copied to clipboard (fallback)');
      }
    } catch (error) {
      console.error('[Debug] Failed to copy logs:', error);
    }
  }, [debugLogs, addDebugLog]);
  
  // --- Hooks Initialization ---
  
  // Общий ref для статуса "Ассистент говорит"
  const isAssistantSpeakingRef = useRef(false);

  // 1. TTS Service (Speech Synthesis)
  const {
    stop: stopTTS,
    resetDeduplication,
    // Оставляем эти переменные только для UI статуса, если нужно
    isPlaying: isTTSPlaying,
    isSynthesizing: isTTSSynthesizing,
    isPlayingRef: isTTSPlayingRef,
    isSynthesizingRef: isTTSSynthesizingRef
  } = useTTS({
    onPlaybackStatusChange: (isActive) => {}
  });

  // Создаем новый speak, который использует ТОЛЬКО внешний API
  const speak = useCallback(async (text: string) => {
    if (!text) return;

    // В VoiceAPI режиме не используем внешний TTS - голос приходит по WebSocket
    if (useVoiceAPIMode) {
      // В VoiceAPI режиме TTS не нужен - голос приходит по WS
      return;
    }

    try {

      const response = await fetch('http://176.109.109.217/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text,
          profile: 'psychologist'
        })
      });

      if (!response.ok) throw new Error(`Ошибка сервера: ${response.status}`);
      
      const result = await response.json();
      if (result.audio_url) {
        const baseUrl = 'http://176.109.109.217';
        const url = result.audio_url.startsWith('http') ? result.audio_url : `${baseUrl}${result.audio_url}`;
        
        const audio = new Audio(url);
        
        setMarkStatus('Говорю');
        await audio.play();
        audio.onended = () => setMarkStatus('Слушаю');
      }
    } catch (err: any) {
      console.error('[TTS] Error:', err);
      setError(`Ошибка озвучки: ${err.message}`);
    }
  }, [addDebugLog]);

  // 2. LLM Service (Logic)
  const {
    processUserMessage,
    loadUserProfile,
    updateUserProfile,
    updateConversationMemory,
    addToConversation,
    isProcessing: isAIProcessing
  } = useLLM({
    userId: user?.id,
    callId: currentCallId,
    onResponseGenerated: async (text) => {
      // В VoiceAPI режиме LLM и TTS на фронте ВЫКЛЮЧЕНЫ
      if (useVoiceAPIMode) return;

      // Update conversation memory after AI response
      if (lastUserMessageRef.current) {
        await updateConversationMemory(lastUserMessageRef.current, text);
        lastUserMessageRef.current = ""; // Clear after use
      }

      await speak(text);
    },
    onError: (err) => setError(err)
  });

  // --- External TTS API integration (/voice-ask) ---

  // Конвертация WebM в WAV для совместимости с сервером
  const convertWebMToWAV = useCallback(async (webmBlob: Blob): Promise<Blob> => {
    try {
      addDebugLog('[AudioConvert] 🔄 Конвертация WebM → WAV...');

      // Создаем AudioContext
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();

      // Преобразуем blob в ArrayBuffer
      const arrayBuffer = await webmBlob.arrayBuffer();

      // Декодируем аудио
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

      // Конвертируем в WAV
      const wavBuffer = audioBufferToWav(audioBuffer);

      // Создаем новый blob
      const wavBlob = new Blob([wavBuffer], { type: 'audio/wav' });

      return wavBlob;
    } catch (error) {
      // Возвращаем оригинальный blob как fallback
      return webmBlob;
    }
  }, [addDebugLog]);

  // Функция конвертации AudioBuffer в WAV
  function audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
    const length = buffer.length;
    const numberOfChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const bitsPerSample = 16;
    const bytesPerSample = bitsPerSample / 8;
    const blockAlign = numberOfChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = length * blockAlign;
    const bufferSize = 44 + dataSize;

    const arrayBuffer = new ArrayBuffer(bufferSize);
    const view = new DataView(arrayBuffer);

    // WAV header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, bufferSize - 8, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numberOfChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    // Конвертируем float данные в 16-bit PCM
    let offset = 44;
    for (let i = 0; i < length; i++) {
      for (let channel = 0; channel < numberOfChannels; channel++) {
        const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]));
        view.setInt16(offset, sample * 0x7FFF, true);
        offset += 2;
      }
    }

    return arrayBuffer;
  }

  const sendToExternalPsychologist = useCallback(async (audioBlob: Blob) => {
    // В VoiceAPI режиме НЕ используем legacy VoiceAsk UI
    // Аудио логика остается активной - это только UI ограничение
    if (useVoiceAPIMode) {
      console.log("[VoiceAsk] UI disabled in realtime mode (audio remains active)");
      return;
    }

    try {
      setIsExternalProcessing(true);

      // Конвертируем WebM в WAV для совместимости с сервером
      const wavBlob = await convertWebMToWAV(audioBlob);

      const formData = new FormData();
      formData.append('profile', 'psychologist');
      formData.append('audio_file', wavBlob, 'user_audio.wav');

      const response = await fetch('http://176.109.109.217/voice-ask', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status}: ${response.statusText} ${text}`);
      }

      const result = await response.json();

      if (result.transcribed_text) {
        addToConversation('user', result.transcribed_text);
      }

      if (result.answer_text) {
        addToConversation('assistant', result.answer_text);
      }

      // Проигрываем аудио-ответ
      if (result.audio_url) {
        try {
          const baseUrl = 'http://176.109.109.217';
          const url: string =
            typeof result.audio_url === 'string' && result.audio_url.startsWith('http')
              ? result.audio_url
              : `${baseUrl}${result.audio_url}`;

          const audio = new Audio(url);
          await audio.play();
        } catch (playErr) {
          console.error('[VoiceAsk] Audio playback error:', playErr);
        }
      }
    } catch (err: any) {
      console.error('[VoiceAsk] API error:', err);
      setError('Ошибка голосового сервера. Проверьте соединение.');
    } finally {
      setIsExternalProcessing(false);
    }
  }, [addDebugLog, addToConversation, convertWebMToWAV]);

  const stopExternalRecording = useCallback(() => {
    const recorder = externalRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    setIsExternalRecording(false);
  }, []);

  const startExternalRecording = useCallback(async () => {
    // В VoiceAPI режиме НЕ стартуем legacy VoiceAsk UI
    // Аудио логика остается активной - это только UI ограничение
    if (useVoiceAPIMode) {
      console.log("[VoiceAsk] UI disabled in realtime mode (audio remains active)");
      return;
    }

    try {
      if (!isCallActive) {
        setError('Сначала начните звонок, затем задайте голосовой вопрос.');
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);

      externalChunksRef.current = [];

      mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          externalChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());

        const blob = new Blob(externalChunksRef.current, { type: 'audio/wav' });

        if (blob.size > 0) {
          await sendToExternalPsychologist(blob);
        }
      };

      externalRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setIsExternalRecording(true);
    } catch (err: any) {
      console.error('[VoiceAsk] Recording failed:', err);
      setError('Не удалось получить доступ к микрофону для голосового вопроса.');
    }
  }, [addDebugLog, isCallActive, sendToExternalPsychologist]);


  // Stable callbacks to prevent useTranscription hook re-initialization
  const handleTranscriptionComplete = useCallback(async (text: string, source: 'browser' | 'openai' | 'manual', audioBlob?: Blob) => {
    // В VoiceAPI режиме НЕ обрабатываем транскрибирование через legacy pipeline
    if (useVoiceAPIMode) {
      return;
    }

    if (!text && !audioBlob) return;

    // Ignore transcription if microphone is muted
    if (isMuted) {
      return;
    }

    try {
      // Stop TTS if user interrupted
      stopTTS();
    resetDeduplication();

      // ПРИОРИТЕТ: Используем внешний TTS API (/voice-ask), если есть аудио-болб
      if (audioBlob || (source === 'openai' && audioBlob)) {
        await sendToExternalPsychologist(audioBlob || new Blob([], { type: 'audio/wav' }));
        return;
      }

    } catch (error) {
      console.error(`[AudioCall] Transcription error:`, error);
      setError("Ошибка обработки голоса. Попробуйте еще раз.");
    }
  }, [isMuted, addDebugLog, stopTTS, resetDeduplication, sendToExternalPsychologist]);

  const handleInterruption = useCallback(() => {
    stopTTS();
    resetDeduplication();
  }, [stopTTS, resetDeduplication]);

  const handleSpeechStart = useCallback(() => {
     // Optional: UI indication
  }, []);

  const handleTranscriptionError = useCallback((err: string) => {
    setError(err);
  }, [setError]);

  // 3. Transcription Service (Speech Recognition)
  const {
    initializeRecognition,
    cleanup: cleanupRecognition,
    transcriptionStatus,
    microphoneAccessGranted,
    microphonePermissionStatus,
    forceOpenAI,
    isIOS,
    transcriptionMode,
    pauseRecordingForTTS,
    resumeRecordingAfterTTS,
    stopRecognition,
    startRecognition,
    testMicrophoneAccess
  } = useTranscription({
    isTTSActiveRef: isAssistantSpeakingRef,
    addDebugLog,
    onTranscriptionComplete: handleTranscriptionComplete,
    onInterruption: handleInterruption,
    onSpeechStart: handleSpeechStart,
    onError: handleTranscriptionError,
    forceMediaRecorder: true
  });

  // Принудительно включаем режим OpenAI (MediaRecorder) для Desktop,
  // чтобы всегда получать Blob для /voice-ask
  useEffect(() => {
    // В VoiceAPI режиме не переключаемся на MediaRecorder
  }, [isCallActive, transcriptionMode, useVoiceAPIMode]);

  // Update TTS playback status change handler with pauseRecordingForTTS/resumeRecordingAfterTTS
  const lastTTSStateRef = useRef<boolean>(false);
  useEffect(() => {
    const isCurrentlySpeaking = isTTSPlaying || isTTSSynthesizing;
    const wasSpeaking = lastTTSStateRef.current;

    // Only act on state changes to prevent multiple calls
    if (isCurrentlySpeaking !== wasSpeaking) {
      lastTTSStateRef.current = isCurrentlySpeaking;

      if (isCurrentlySpeaking) {
        setMarkStatus('Говорю');
        pauseRecordingForTTS?.();
      } else {
        setMarkStatus('Слушаю');
        if (isCallActiveRef.current) {
          resumeRecordingAfterTTS?.();
        }
      }
    }
  }, [isTTSPlaying, isTTSSynthesizing, pauseRecordingForTTS, resumeRecordingAfterTTS]);

  useEffect(() => {
    isAssistantSpeakingRef.current = isTTSPlaying || isTTSSynthesizing;
    
    // Update video based on TTS state
    if (videoRef.current) {
      if (isAssistantSpeakingRef.current) {
        videoRef.current.play().catch(() => {});
    } else {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      }
    }
  }, [isTTSPlaying, isTTSSynthesizing]);

  // Update Mark status based on AI processing and TTS state
  useEffect(() => {
    if (isAIProcessing) {
      setMarkStatus('Думаю');
    } else if (isTTSPlaying) {
      setMarkStatus('Говорю');
    } else if (isTTSSynthesizing) {
      setMarkStatus('Генерирую голос');
    } else {
      setMarkStatus('Слушаю');
    }
  }, [isAIProcessing, isTTSPlaying, isTTSSynthesizing]);

  useEffect(() => {
    isCallActiveRef.current = isCallActive;
  }, [isCallActive]);

  // --- Lifecycle & Logic ---

  const initializeUser = useCallback(async () => {
    try {
      let email: string = '';
      let name: string = '';

      if (authUser?.email) {
        // Authenticated user - use real credentials
        email = authUser?.email;
        name = authUser?.name ?? authUser?.email;
      } else {
        // Anonymous user - generate unique identifier based on browser fingerprint
        const fingerprint = navigator.userAgent + navigator.language + screen.width + screen.height;
        const uniqueId = btoa(fingerprint).replace(/[^a-zA-Z0-9]/g, '').substring(0, 32);
        email = `anonymous_${uniqueId}@zenmindmate.com`;
        name = 'Анонимный пользователь';
      }

      const userData = await userApi.getOrCreateUser(email, name);
      setUser(userData);
      
      const wallet = await walletApi.getWallet(userData?.id);
      setWalletBalance(wallet?.balance);
    } catch (err) {
      console.error('Error initializing user:', err);
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    initializeUser();
  }, [initializeUser]);

  const startCall = async () => {
    if (!user || isCallActive) return;
    setIsInitializingCall(true);
    setError(null);

    // iOS-specific safety check
    // iOS specific initialization

    try {
      // Check audio access (subscription/limits)
      const accessCheck = await subscriptionApi.checkAudioAccess(user?.id);
      if (!accessCheck.allowed) {
        setError(accessCheck.reason === 'no_subscription'
          ? "Требуется активная подписка для голосовых звонков."
          : accessCheck.reason === 'subscription_inactive'
          ? "Ваша подписка не активна."
          : accessCheck.reason === 'subscription_expired'
          ? "Срок действия подписки истёк."
          : accessCheck.reason === 'limit_exceeded'
          ? "Превышен лимит голосовых сессий."
          : "Доступ к голосовым звонкам ограничен."
        );
        if (accessCheck.reason === 'no_subscription' || accessCheck.reason === 'subscription_expired') {
          navigate('/subscription');
        }
        return;
      }

      // Check wallet balance (at least 1 minute)
      const wallet = await walletApi.getWallet(user?.id);
      setWalletBalance(wallet?.balance);
      if ((wallet?.balance || 0) < 8) {
        setError("Недостаточно средств. Пополните кошелёк (минимум 8₽).");
        navigate('/subscription');
        return;
      }

      // Create Call Session (but don't count as used session yet)
      const call = await audioCallApi.createAudioCall(user?.id);
      setCurrentCallId(call?.id);
      
      // Load User Profile
      await loadUserProfile();

      // Don't increment session count here - will be done in endCall if conversation actually happened

      // Check microphone permission before initializing recognition
      if (microphonePermissionStatus === 'denied') {
        setError("Доступ к микрофону заблокирован. Разрешите доступ в настройках браузера и перезагрузите страницу.");
        setIsInitializingCall(false);
        return;
      }

      // Выбор режима работы
      if (useVoiceAPIMode) {
        // Новый Voice API режим
        await startVoiceAPISession();
      } else {
        // Старый режим (OpenAI + HTTP)
      await initializeRecognition();
      }
      
      // UI Updates
      setIsCallActive(true);
      setCallDuration(0);
      setMarkStatus('Приветствую');
      
      // Initial Greeting
      setTimeout(async () => {
         const greeting = "Здравствуйте. Я Марк, психолог. Рад вас слышать. Что вас беспокоит?";
         addToConversation('assistant', greeting);

         // iOS-specific delay before TTS
         if (isIOS) {
           await new Promise(resolve => setTimeout(resolve, 500));
         }

         try {
         await speak(greeting);
         } catch (error) {
          console.error(`[TTS] Initial greeting failed:`, error);
         }
      }, 1000);

      // Start Timer
      callTimerRef.current = window.setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);

    } catch (err: any) {
      console.error("Start call error:", err);
      setError(err.message || "Не удалось начать звонок");
      cleanupRecognition(false); // Don't reset microphone state on start error
      setCurrentCallId(null);
                } finally {
      setIsInitializingCall(false);
    }
  };

  // Voice API Session Management
  const startVoiceAPISession = async () => {
    try {
      // Активируем AudioContext перед началом сессии (важно для воспроизведения звука)
      try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        if (audioContext.state === 'suspended') {
          console.log('[VoiceAPI] 🎵 Activating AudioContext...');
          await audioContext.resume();
          console.log('[VoiceAPI] ✅ AudioContext activated, state:', audioContext.state);
          addDebugLog('[VoiceAPI] ✅ AudioContext activated');
        } else {
          console.log('[VoiceAPI] 🎵 AudioContext already active, state:', audioContext.state);
        }
      } catch (audioErr) {
        console.warn('[VoiceAPI] ⚠️ Failed to pre-activate AudioContext:', audioErr);
        // Не критично, продолжаем
      }

      pcmEncoderRef.current = new PCMEncoder();
      pcmDecoderRef.current = new PCMDecoder();

      const session = await voiceAPI.createSession('psychologist');
      console.log('[VoiceAPI] Session created:', session.id);
      addDebugLog(`[VoiceAPI] ✅ Session created: ${session.id}`);

      // Логируем параметры сессии
      if (session.ws_url) {
        console.log('[VoiceAPI] WS URL:', session.ws_url);
        addDebugLog(`[VoiceAPI] WS URL: ${session.ws_url}`);
      }

      await voiceAPI.connect(session);
      console.log('[VoiceAPI] WebSocket connected');
      addDebugLog('[VoiceAPI] ✅ WebSocket connected');

      voiceAPI.onEvent = handleVoiceAPIEvent;
      await startPCMStreaming();

      console.log('[VoiceAPI] Ready for conversation');
      addDebugLog('[VoiceAPI] ✅ Ready for conversation');
    } catch (error: any) {
      // Улучшенная обработка ошибок - извлекаем читаемое сообщение
      const normalizeErrorMessage = (err: unknown): string => {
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

        return 'Failed to start voice session';
      };

      const errorMessage = normalizeErrorMessage(error);
      
      console.error('[VoiceAPI] Session start failed:', {
        error: errorMessage,
        originalError: error,
        stack: error?.stack
      });
      
      addDebugLog(`[VoiceAPI] ❌ Session start failed: ${errorMessage}`);
      
      // Cleanup микрофона при ошибке
      if (pcmEncoderRef.current) {
        try {
          pcmEncoderRef.current.dispose();
          pcmEncoderRef.current = null;
        } catch (cleanupError) {
          console.error('[VoiceAPI] Cleanup error:', cleanupError);
        }
      }
      
      // User-friendly сообщение
      const userMessage = errorMessage.includes('connection') || errorMessage.includes('timeout')
        ? 'Не удалось подключиться к голосовому серверу. Проверьте интернет-соединение.'
        : errorMessage.includes('Voice API')
        ? 'Ошибка голосового сервера. Попробуйте позже.'
        : 'Не удалось начать голосовую сессию. Попробуйте еще раз.';
      
      setError(userMessage);
      throw new Error(userMessage);
    }
  };

  const startPCMStreaming = async () => {
    try {
      // Получаем доступ к микрофону
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true
        }
      });

      // Запускаем PCM кодирование
      if (pcmEncoderRef.current) {
        await pcmEncoderRef.current.startRecording(
          stream,
          { sampleRate: 16000, channels: 1, bitsPerSample: 16 },
          (pcmData) => {
            // Блокировка отправки PCM во время TTS (анти self-loop)
            if (isAssistantTTSActiveRef.current) return;
            // Отправляем PCM данные по WebSocket
            voiceAPI.sendAudio(pcmData);
          }
        );
      }

    } catch (error: any) {
      console.error('[VoiceAPI] PCM streaming failed:', error.message);
      throw error;
    }
  };

  const handleVoiceAPIEvent = (event: VoiceEvent) => {
    console.log('[VoiceAPI] Event:', event.type, event.text || '');

    switch (event.type) {
      case 'partial':
        // ❌ НИЧЕГО не сохраняем в диалог
        return;

      case 'final': {
        const text = (event.text || "").trim();
        if (!text) return;

        // защита от дублей
        if (text === lastFinalUtteranceRef.current) return;
        lastFinalUtteranceRef.current = text;

        addToConversation('user', text);
        lastUserMessageRef.current = text;

        setMarkStatus(`Вы сказали: ${text}`);
        return;
      }

      case 'tts_start':
        console.log('[VoiceAPI] 🎵 TTS_START received, setting isAssistantTTSActive = true');
        isAssistantTTSActiveRef.current = true;
        setMarkStatus('Говорю');
        break;

      case 'tts_end':
        console.log('[VoiceAPI] 🎵 TTS_END received, setting isAssistantTTSActive = false');
        isAssistantTTSActiveRef.current = false;
        setMarkStatus('Слушаю');

        // В VoiceAPI режиме делаем cleanup только после tts_end
        if (useVoiceAPIMode && !isCallActiveRef.current) {
          console.log('[VoiceAPI] 🔧 Doing cleanup after tts_end...');
          stopTTS();
          cleanupRecognition(true);
          stopRecognition?.();
          resetDeduplication?.();

          // Cleanup PCM encoders/decoders
          if (pcmEncoderRef.current) {
            pcmEncoderRef.current.dispose();
            pcmEncoderRef.current = null;
          }
          if (pcmDecoderRef.current) {
            pcmDecoderRef.current.dispose();
            pcmDecoderRef.current = null;
          }
        }
        break;

      case 'status':
        if (event.text === 'connected') {
          setMarkStatus('Соединение установлено');
        } else if (event.text === 'disconnected') {
          setMarkStatus('Соединение разорвано');
        } else if (event.text === 'ready') {
          setMarkStatus('Психолог готов к разговору');
        }
        break;

      case 'error':
        setError(`Voice API ошибка: ${event.text}`);
        break;
    }
  };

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

  const endCall = async () => {
    console.log('[AudioCall] Call ended');

    isCallActiveRef.current = false;
    setIsCallActive(false);
    setMarkStatus('Готов к разговору');

    stopTTS();
    cleanupRecognition(true);
    stopRecognition?.();
    resetDeduplication?.();

    let summary = '';
    // Voice API cleanup
    if (useVoiceAPIMode) {
      console.log('[VoiceAPI] Cleaning up Voice API session...');
      summary = await finishVoiceSession(); // Сначала завершить сессию и получить summary
      voiceAPI.disconnect();

      if (pcmEncoderRef.current) {
        pcmEncoderRef.current.dispose();
        pcmEncoderRef.current = null;
      }

      if (pcmDecoderRef.current) {
        pcmDecoderRef.current.dispose();
        pcmDecoderRef.current = null;
      }
    }

    if (currentCallId) {
      try {
        await audioCallApi.endAudioCall(currentCallId, callDuration, summary || undefined);

        // Charge per full minute (8 ₽/min)
        const minutes = Math.floor(callDuration / 60);
        if (minutes > 0) {
          try {
            const result = await walletApi.debit(user?.id, minutes * 8, 'voice_call', `call-${currentCallId}`);
            setWalletBalance(result?.balance);
            addDebugLog(`[Billing] Charged ${minutes} min x 8₽ = ${minutes * 8}₽`);
          } catch (debitErr: any) {
            if (debitErr?.status === 402) {
              setError("Недостаточно средств для оплаты звонка. Пополните кошелёк.");
            } else {
              console.error("Wallet debit error:", debitErr);
              setError("Не удалось списать оплату за звонок");
            }
          }
        } else {
          addDebugLog(`[Billing] Call shorter than 1 minute, no charge`);
        }
      } catch (err) {
        console.error("Error ending call:", err);
      }
    }

    // Update user profile with final session data (but don't increment counter here)
    try {
      await updateUserProfile("", ""); // Empty strings to trigger profile save
    } catch (err) {
      console.error("Error updating user profile:", err);
    }

      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
    }

      setIsCallActive(false);
      setCallDuration(0);
      setCurrentCallId(null);
    setError(null);
  };

  const toggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
      resumeRecordingAfterTTS?.(); // Resume audio recording
      addDebugLog(`[AudioCall] 🎤 Microphone unmuted - recording resumed`);
    } else {
      setIsMuted(true);
      pauseRecordingForTTS?.(); // Pause audio recording
      addDebugLog(`[AudioCall] 🔇 Microphone muted - recording paused`);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // --- Render ---

  const isMobile = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(navigator.userAgent.toLowerCase());

  return (
    <div className="h-screen overflow-hidden bg-calm-gradient flex flex-col">
      <Navigation />
      <div className="flex-1 overflow-hidden px-4 pt-20 pb-4 flex items-center">
        <div className="container mx-auto max-w-2xl">
          <div className="text-center mb-6 animate-fade-in">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">Аудио звонок</h1>
            <p className="text-muted-foreground">Голосовая сессия с ИИ-психологом</p>
          </div>

          {/* Режим работы */}
          <div className="mb-6 flex justify-center">
            <div className="bg-card/50 backdrop-blur-sm rounded-lg p-4 border border-border">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={useVoiceAPIMode}
                    onChange={(e) => setUseVoiceAPIMode(e.target.checked)}
                    className="rounded border-border"
                  />
                  Voice API (WebSocket)
                </label>
                <span className="text-muted-foreground text-xs">
                  {useVoiceAPIMode ? '🎯 Новый режим' : '📡 Старый режим (HTTP)'}
                </span>
              </div>
            </div>
          </div>

          <Card className="bg-card-gradient border-2 border-border shadow-strong p-6 md:p-8 text-center animate-scale-in">
            {isInitializingCall ? (
              <div className="space-y-8">
                 <div className="w-[180px] h-[180px] sm:w-[260px] sm:h-[260px] mx-auto rounded-full overflow-hidden shadow-strong">
                  <video ref={videoRef} src="/Untitled Video.mp4" className="w-full h-full object-cover pointer-events-none" muted loop playsInline />
                </div>
                <h2 className="text-2xl font-bold">Инициализация...</h2>
              </div>
            ) : !isCallActive ? (
              <div className="space-y-8">
                <div className="w-[180px] h-[180px] sm:w-[260px] sm:h-[260px] mx-auto rounded-full overflow-hidden shadow-strong">
                  <video ref={videoRef} src="/Untitled Video.mp4" className="w-full h-full object-cover pointer-events-none" muted loop playsInline />
                </div>

                <div>
                  <h2 className="text-2xl font-bold mb-2">Начать звонок</h2>
                  <p className="text-muted-foreground">Нажмите кнопку ниже, чтобы начать</p>
                  
                  {isMobile && (
                    <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <p className="text-sm text-blue-800">📱 Мобильное устройство обнаружено</p>
                      {isIOS && <p className="text-xs text-blue-600 mt-1">Оптимизировано для iOS</p>}
                    </div>
                  )}

                  {typeof walletBalance === 'number' && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      Баланс: {walletBalance.toFixed(2)}₽ • 1 мин = 8₽
                    </p>
                  )}
                </div>

                <Button
                  onClick={startCall}
                  size="lg"
                  className="bg-hero-gradient text-white hover:shadow-lg shadow-medium text-lg px-12 py-6"
                  disabled={loading}
                >
                  <Phone className="w-6 h-6 mr-2" />
                  {loading ? "Загрузка..." : "Позвонить"}
                </Button>

                {error && <p className="text-sm text-destructive mt-4">{error}</p>}
              </div>
            ) : (
              <div className="space-y-8">
                 <div className="w-[220px] h-[220px] sm:w-[320px] sm:h-[320px] mx-auto rounded-full overflow-hidden shadow-strong">
                  <video ref={videoRef} src="/Untitled Video.mp4" className="w-full h-full object-cover pointer-events-none" muted loop playsInline />
                </div>

                <div>
                  <h2 className="text-2xl font-bold mb-2">Марк</h2>
                  <div className="text-lg font-medium text-primary mb-1">{markStatus}</div>
                  <div className="text-sm text-muted-foreground">{formatDuration(callDuration)}</div>
                </div>

                <div className="flex justify-center gap-4">
                  <Button
                    onClick={toggleMute}
                    size="lg"
                    variant={isMuted ? "destructive" : "outline"}
                    className="rounded-full w-16 h-16 p-0"
                  >
                    {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                  </Button>

                  {(isTTSPlaying || isTTSSynthesizing) && (
                    <Button
                      onClick={() => {
                        stopTTS();
                        resetDeduplication();
                        resumeRecordingAfterTTS?.();
                      }}
                      size="lg"
                      variant="destructive"
                      className="rounded-full w-16 h-16 p-0 animate-pulse"
                      title="Прервать"
                    >
                      <Square className="w-6 h-6" />
                    </Button>
                  )}

                  <Button
                    onClick={endCall}
                    size="lg"
                    variant="destructive"
                    className="rounded-full w-16 h-16 p-0 shadow-medium"
                  >
                    <PhoneOff className="w-6 h-6" />
                  </Button>
                </div>

                {/* Кнопка голосового вопроса через внешний TTS API */}
                <div className="mt-4 flex flex-col items-center gap-2">
                  <Button
                    onClick={isExternalRecording ? stopExternalRecording : startExternalRecording}
                    size="sm"
                    variant="outline"
                    disabled={isExternalProcessing}
                    className="flex items-center gap-2 text-xs"
                  >
                    {isExternalRecording ? <Square className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                    {isExternalRecording ? 'Остановить вопрос (TTS API)' : 'Спросить голосом (TTS API)'}
                  </Button>
                  {isExternalProcessing && (
                    <p className="text-xs text-primary/80">
                      Обработка ответа психолога...
                    </p>
                  )}
                </div>

                {/* Debug Logs Toggle */}
                <div className="mt-4 flex justify-center">
                  <Button
                    onClick={toggleDebugLogs}
                    size="sm"
                    variant="outline"
                    className="flex items-center gap-2 text-xs"
                  >
                    <Bug className="w-3 h-3" />
                    {showDebugLogs ? 'Скрыть отладку' : 'Показать отладку'}
                  </Button>
                </div>

                {/* Mobile/No-Mic Text Fallback */}
                {microphonePermissionStatus === 'denied' && (
                  <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <h3 className="text-sm font-medium mb-3 text-red-800">
                      🚫 Доступ к микрофону заблокирован
                    </h3>
                    <div className="space-y-3">
                      <p className="text-sm text-red-600">
                        Браузер заблокировал доступ к микрофону. Разрешите доступ для использования голосового чата.
                      </p>
                      <div className="text-xs text-gray-600 space-y-2">
                        <div>
                          <p className="font-medium">🔧 Как разрешить доступ:</p>
                          <ol className="list-decimal list-inside space-y-1 ml-2 mt-1">
                            <li>В адресной строке браузера нажмите на 🔒 (замочек)</li>
                            <li>Выберите "Разрешить" для микрофона</li>
                            <li>Перезагрузите страницу</li>
                          </ol>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <Button
                          onClick={() => window.location.reload()}
                          size="sm"
                          className="text-xs"
                        >
                          🔄 Перезагрузить страницу
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {!microphoneAccessGranted && microphonePermissionStatus !== 'denied' && (
                   <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                     <h3 className="text-sm font-medium mb-3 text-red-800">
                       🚫 Проблема с микрофоном
                     </h3>
                     {isIOS ? (
                       <div className="space-y-3">
                         <div className="space-y-2">
                           <p className="text-sm text-red-600 mb-1">
                             <strong>Проблема с доступом к микрофону на iPhone</strong>
                           </p>
                           <div className="text-xs text-gray-600 space-y-2">
                             <div>
                               <p className="font-medium">🔧 Попробуйте эти решения по порядку:</p>
                               <ol className="list-decimal list-inside space-y-1 ml-2 mt-1">
                                 <li>Перезагрузите Safari (двойное нажатие на home, свайп вверх)</li>
                                 <li>Откройте <strong>Настройки</strong> → <strong>Safari</strong> → <strong>Микрофон</strong> → <strong>Разрешить</strong></li>
                                 <li>Перезагрузите iPhone</li>
                                 <li>Попробуйте другой браузер (Chrome, Firefox)</li>
                                 <li>Проверьте что сайт использует HTTPS (замок в адресной строке)</li>
                               </ol>
                             </div>

                             <div className="bg-blue-50 p-2 rounded border border-blue-200">
                               <p className="text-blue-800 font-medium text-xs">💡 Дополнительные советы:</p>
                               <ul className="text-blue-700 text-xs space-y-1 mt-1 ml-2">
                                 <li>• Убедитесь что другие вкладки Safari закрыты</li>
                                 <li>• Попробуйте в частном режиме (новая вкладка → приватно)</li>
                                 <li>• Проверьте что микрофон устройства работает (диктофон)</li>
                                 <li>• Если ничего не помогает - обратитесь в поддержку</li>
                               </ul>
                             </div>

                             <div className="flex gap-2 mt-3">
                               <Button
                                 onClick={() => window.location.reload()}
                                 size="sm"
                                 className="text-xs bg-blue-600 hover:bg-blue-700"
                               >
                                 🔄 Перезагрузить страницу
                               </Button>
                               <Button
                                 onClick={async () => {
                                   const result = await testMicrophoneAccess();
                                   if (result?.success) {
                                     alert(`✅ Доступ к микрофону работает! (${result?.tracks} треков)\nПерезагрузите страницу для начала разговора.`);
                                   } else {
                                     alert(`❌ Доступ все еще заблокирован.\nОшибка: ${result?.error}\n${result?.message}\n\nСледуйте инструкциям выше.`);
                                   }
                                 }}
                                 size="sm"
                                 variant="outline"
                                 className="text-xs"
                               >
                                 🔧 Проверить доступ
                               </Button>
                             </div>
                           </div>
                         </div>
                       </div>
                     ) : (
                       <div className="space-y-1">
                     <p className="text-sm text-red-600 mb-1">
                           Ваш микрофон занят другим приложением
                     </p>
                     <p className="text-xs text-gray-500">
                           Проверьте, не используется ли микрофон другим приложением или вкладкой браузера.
                     </p>
                         <Button
                           onClick={() => window.location.reload()}
                           size="sm"
                           className="mt-2 text-xs"
                         >
                           🔄 Перезагрузить страницу
                         </Button>
                       </div>
                     )}
                  </div>
                )}

                {transcriptionStatus && (
                  <p className="text-sm text-primary/80 animate-pulse">{transcriptionStatus}</p>
                )}
                
                {error && <p className="text-sm text-destructive">{error}</p>}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Debug Logs Panel */}
      <DebugLogs
        logs={debugLogs}
        isVisible={showDebugLogs}
        onToggle={toggleDebugLogs}
        onClear={clearDebugLogs}
        onCopy={copyDebugLogs}
      />
    </div>
  );
};

export default AudioCall;
