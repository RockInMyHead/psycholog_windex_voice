import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useDeviceProfile } from './useDeviceProfile';
import { useAudioCapture } from './useAudioCapture';
import { useVAD } from './useVAD';
import { useBrowserSTT } from './useBrowserSTT';
import { useOpenAISTT } from './useOpenAISTT';
import { useTTSEchoGuard } from './useTTSEchoGuard';
import { useSTTTextProcessor } from './useSTTTextProcessor';

interface UseTranscriptionProps {
  onTranscriptionComplete: (text: string, source: 'browser' | 'openai' | 'manual', audioBlob?: Blob) => void;
  onSpeechStart?: () => void;
  onInterruption?: () => void; // Called when user interrupts via voice
  isTTSActiveRef: React.MutableRefObject<boolean>; // To check if TTS is playing for echo cancellation
  onError?: (error: string) => void;
  forceMediaRecorder?: boolean; // New prop to force blob capture
}

export const useTranscription = ({
  onTranscriptionComplete,
  onSpeechStart,
  onInterruption,
  isTTSActiveRef,
  onError,
  forceMediaRecorder = true, // Default to true for your TTS API needs
  addDebugLog = console.log
}: UseTranscriptionProps & { addDebugLog?: (message: string) => void }) => {
  // Device detection (synchronously initialized, never null)
  const { profile: deviceProfile, getTranscriptionStrategy, shouldForceOpenAI } = useDeviceProfile();

  const [transcriptionStatus, setTranscriptionStatus] = useState<string | null>(null);
  const [transcriptionMode, setTranscriptionMode] = useState<'browser' | 'openai'>('browser');
  const [microphoneAccessGranted, setMicrophoneAccessGranted] = useState(false);
  const [microphonePermissionStatus, setMicrophonePermissionStatus] = useState<'unknown' | 'granted' | 'denied' | 'prompt'>('unknown');

  // TTS Echo Guard
  const ttsGuard = useTTSEchoGuard(deviceProfile);

  // Text processing
  const textProcessor = useSTTTextProcessor();

  // Audio capture
  const audioCapture = useAudioCapture(deviceProfile);

  // Voice Activity Detection
  const vad = useVAD(deviceProfile);

  // Новые флаги состояния STT
  const shouldListenRef = useRef(false);   // "нам нужно слушать"
  const isListeningRef = useRef(false);    // "фактически слушаем" (ТОЛЬКО по onstart/onend)
  const startInFlightRef = useRef(false);

  // OpenAI STT
  const openaiSTT = useOpenAISTT(deviceProfile);

  // Mobile transcription timer
  const mobileTranscriptionTimerRef = useRef<number | null>(null);

  // P0-4: Лок на рестарты recorder (защита от "штормов")
  const restartLockRef = useRef(false);

  // --- Mobile Transcription Timer ---
  const startMobileTranscriptionTimer = useCallback(() => {
    if (mobileTranscriptionTimerRef.current) return;

    // P0-6: Platform-specific timer intervals (с запасом для iOS):
    // - iOS: 3500ms (Safari needs more time for stable chunks, чтобы chunkDuration=3000 успел прилететь)
    // - Android: 2500ms (standard)
    // - Desktop: 2000ms (faster response on powerful devices)
    const timerInterval = deviceProfile.isIOS ? 3500 : deviceProfile.isAndroid ? 2500 : 2000;
    addDebugLog(`[Transcription] Starting timer (${timerInterval}ms interval) for ${deviceProfile.isIOS ? 'iOS' : deviceProfile.isAndroid ? 'Android' : 'Desktop'}`);

    mobileTranscriptionTimerRef.current = window.setInterval(async () => {
      const now = Date.now();

      // Don't process if TTS is active or in echo protection
      if (ttsGuard.shouldSuppressSTT(now)) {
        return;
      }

      try {
        // Check if recording is active and not paused
        addDebugLog(`[Timer] Recording state: isRecording=${audioCapture.state.isRecording}, isPaused=${audioCapture.state.isPaused}, chunks=${audioCapture.state.recordedChunks.length}`);

        // For continuous recording, we need accumulated chunks from the last timer interval
        // Instead of requestData (which may not work reliably), let's use accumulated chunks directly
        const blob = audioCapture.getAndClearChunks();
        addDebugLog(`[Timer] Got accumulated blob: ${blob?.size || 0} bytes`);

        // If no accumulated data, wait a bit more for chunks to arrive naturally
        let finalBlob = blob;
        if (!blob || blob.size === 0) {
          addDebugLog(`[Timer] No accumulated data, waiting 500ms for natural chunk accumulation`);
          await new Promise(resolve => setTimeout(resolve, 500));

          // Try to get chunks again
          finalBlob = audioCapture.getAndClearChunks();
          if (finalBlob && finalBlob.size > 0) {
            addDebugLog(`[Timer] Got data on retry: ${finalBlob.size} bytes`);
          } else {
            addDebugLog(`[Timer] Still no data after retry`);
          }
        }

        // Recording continues automatically without restart

        // P0-3: Check if we should send this audio (синхронизируем с timerInterval)
        const expectedMs = timerInterval;
        if (finalBlob && finalBlob.size > 0 && await vad.shouldSendAudio(finalBlob, expectedMs)) {
          addDebugLog(`[Timer] ✅ Phrase detected (${finalBlob.size} bytes)`);
          
          if (forceMediaRecorder) {
            // Для вашего TTS API нам НЕ НУЖНА транскрибация здесь, 
            // так как /voice-ask сделает её сам. Просто отдаем болб.
            onTranscriptionComplete("", 'external', finalBlob);
          } else {
            // Старый путь с OpenAI STT
          setTranscriptionStatus("Отправляю аудио на сервер...");
          const text = await openaiSTT.transcribeWithOpenAI(finalBlob);

          if (text) {
            const normalized = textProcessor.normalizeSTT(text);
            if (normalized) {
              addDebugLog(`[Mobile] ✅ Transcribed: "${normalized}"`);
              vad.markSendTime(now);
                onTranscriptionComplete(normalized, 'openai', finalBlob);
              }
            }
          }
          setTranscriptionStatus("");
        } else {
          // If blob is empty or too small, just continue recording
          if (!blob || blob.size === 0) {
            addDebugLog(`[Timer] Empty blob, continuing recording`);
          }
        }
      } catch (error) {
        addDebugLog(`[Mobile] Error in timer: ${error}`);
        // P0-4: Check if recording is still active (с локом против штормов)
        if (!audioCapture.state.isRecording && audioCapture.state.audioStream && !restartLockRef.current) {
          restartLockRef.current = true;
          try {
            await audioCapture.startRecording(audioCapture.state.audioStream);
            addDebugLog(`[Timer] Recording restarted after error`);
          } catch (restartError) {
            addDebugLog(`[Timer] Failed to restart recording: ${restartError}`);
          } finally {
            window.setTimeout(() => (restartLockRef.current = false), 1500);
          }
        }
      }
    }, timerInterval); // Platform-specific interval
  }, [deviceProfile.isIOS, deviceProfile.isAndroid, ttsGuard, audioCapture, vad, openaiSTT, textProcessor, onTranscriptionComplete, addDebugLog, setTranscriptionStatus]);

  const stopMobileTranscriptionTimer = useCallback(() => {
    if (mobileTranscriptionTimerRef.current) {
      addDebugLog(`[Mobile] Stopping transcription timer`);
      clearInterval(mobileTranscriptionTimerRef.current);
      mobileTranscriptionTimerRef.current = null;
    }
  }, [addDebugLog]);

  // --- Initialization ---
  const initializeRecognition = useCallback(async () => {
    addDebugLog(`[Init] 🚀 Starting recognition initialization...`);

    // Check microphone permissions
    if (navigator.permissions && navigator.permissions.query) {
      try {
        const result = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setMicrophonePermissionStatus(result.state);
        addDebugLog(`[Permissions] Microphone permission status: ${result.state}`);

        result.addEventListener('change', () => {
          setMicrophonePermissionStatus(result.state);
          addDebugLog(`[Permissions] Microphone permission changed to: ${result.state}`);
        });
      } catch (error) {
        addDebugLog(`[Permissions] Could not query microphone permissions: ${error}`);
      }
    } else {
      addDebugLog(`[Permissions] Permissions API not available`);
    }

    // Additional iOS diagnostics
    if (deviceProfile.isIOS) {
      addDebugLog(`[iOS Diagnostics] HTTPS: ${location.protocol === 'https:'}, Permissions API: ${!!navigator.permissions}, Secure Context: ${window.isSecureContext}`);
    }

    // Reset state
    textProcessor.clearDuplicates();
    vad.resetVADState();
    ttsGuard.setTTSActive(false, 0);

    // Get microphone stream with progressive fallback
    try {
      let stream: MediaStream;

      if (deviceProfile.isIOS) {
        // iOS progressive approach: try simple constraints first, then advanced
        addDebugLog(`[Mic] iOS: Trying simple constraints first...`);

        try {
          // Step 1: Try minimal constraints
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
          });
          addDebugLog(`[Mic] ✅ iOS simple constraints worked | Tracks: ${stream.getTracks().length}`);
        } catch (simpleError) {
          addDebugLog(`[Mic] ❌ iOS simple constraints failed: ${simpleError.message}, trying advanced...`);

          // Step 2: Try advanced constraints
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              sampleRate: { ideal: 16000 },
              channelCount: { ideal: 1 }
            }
          });
          addDebugLog(`[Mic] ✅ iOS advanced constraints worked | Tracks: ${stream.getTracks().length}`);
        }
      } else {
        // Desktop: use full constraints directly
        const constraints = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: { ideal: 44100 },
          channelCount: { ideal: 1 }
        };

        addDebugLog(`[Mic] Desktop: Requesting access with constraints...`);
        stream = await navigator.mediaDevices.getUserMedia({ audio: constraints });
        addDebugLog(`[Mic] ✅ Desktop access granted | Tracks: ${stream.getTracks().length}`);
      }

      // Additional iOS diagnostics and track validation
      const audioTracks = stream.getAudioTracks();

      if (deviceProfile.isIOS) {
        addDebugLog(`[iOS] Validating ${audioTracks.length} audio tracks...`);

        audioTracks.forEach((track, index) => {
          addDebugLog(`[iOS Track ${index}] enabled: ${track.enabled}, muted: ${track.muted}, readyState: ${track.readyState}, label: ${track.label}`);

          // Check if track is actually working
          if (!track.enabled) {
            addDebugLog(`[iOS] ⚠️ Track ${index} is disabled, trying to enable...`);
            track.enabled = true;
          }

          // Monitor track state changes
          track.onended = () => addDebugLog(`[iOS] Track ${index} ended`);
          track.onmute = () => addDebugLog(`[iOS] Track ${index} muted`);
          track.onunmute = () => addDebugLog(`[iOS] Track ${index} unmuted`);
        });

        // iOS specific: wait a bit for tracks to stabilize
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Final validation
      const activeTracks = audioTracks.filter(track => track.enabled && !track.muted);
      if (activeTracks.length === 0) {
        throw new Error('No active audio tracks available');
      }

      addDebugLog(`[Mic] ✅ Final validation passed | Active tracks: ${activeTracks.length}`);
      setMicrophoneAccessGranted(true);

      // Start volume monitoring for interruption detection (lightweight, doesn't conflict)
      vad.startVolumeMonitoring(stream, onInterruption);

      // Choose transcription strategy
      const forceOpenAI = shouldForceOpenAI(deviceProfile);

      // P0-1: iOS всегда использует OpenAI для стабильности
      // forceMediaRecorder=true заставляет использовать MediaRecorder даже на Desktop
      const useOpenAI = deviceProfile.isIOS || forceOpenAI || forceMediaRecorder;

      addDebugLog(`[Strategy] Device: ${deviceProfile.isIOS ? 'iOS' : deviceProfile.isAndroid ? 'Android' : 'Desktop'} | ForceMediaRecorder: ${forceMediaRecorder} | Using: ${useOpenAI ? 'OpenAI/MediaRecorder' : 'Browser'}`);

      if (useOpenAI) {
        // OpenAI mode: needs MediaRecorder
        setTranscriptionMode('openai');
        
        // ВАЖНО: MediaRecorder стартуем только в OpenAI режиме
        await audioCapture.startRecording(stream);
        
        startMobileTranscriptionTimer();
        addDebugLog(`[Strategy] Started OpenAI mode with MediaRecorder`);
      } else {
        // Browser mode: НЕ запускаем MediaRecorder (избегаем конфликтов)
          setTranscriptionMode('browser');
          browserSTT.start();
        addDebugLog(`[Strategy] Started Browser STT mode (no MediaRecorder)`);
      }

    } catch (error: any) {
      console.error('[Mic] ❌ Failed:', error);
      setMicrophoneAccessGranted(false);

      // Enhanced error handling for iOS with detailed diagnostics
      let userFriendlyErrorMessage = "Ошибка доступа к микрофону";
      let diagnosticInfo = {
        errorName: error.name,
        errorMessage: error.message,
        isIOS: deviceProfile.isIOS,
        httpsEnabled: window.isSecureContext,
        permissionsAPISupported: !!navigator.permissions,
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString()
      };

      addDebugLog(`[Mic Error] Detailed diagnostics: ${JSON.stringify(diagnosticInfo, null, 2)}`);

      if (deviceProfile.isIOS) {
        // iOS-specific error handling with progressive solutions
        if (error.name === 'NotAllowedError') {
          userFriendlyErrorMessage = "Доступ к микрофону запрещен. Следуйте инструкциям настройки выше. Если проблема persists, попробуйте: 1) Перезагрузить iPhone 2) Очистить кэш Safari 3) Использовать другой браузер.";
        } else if (error.name === 'NotFoundError') {
          userFriendlyErrorMessage = "Микрофон не найден или не работает. Проверьте: 1) Работает ли микрофон в других приложениях (Диктофон) 2) Нет ли физических повреждений 3) Подключен ли внешний микрофон.";
        } else if (error.name === 'NotReadableError') {
          userFriendlyErrorMessage = "Микрофон занят системой iOS. Попробуйте: 1) Перезагрузить iPhone 2) Закрыть все другие приложения 3) Перезапустить Safari 4) Временно отключить Siri и другие сервисы.";
        } else if (error.name === 'SecurityError') {
          userFriendlyErrorMessage = "Требуется защищенное соединение. Убедитесь что адрес начинается с 'https://' и сайт использует SSL-сертификат.";
        } else if (error.name === 'AbortError') {
          userFriendlyErrorMessage = "Запрос был прерван. Попробуйте еще раз. Если проблема повторяется - перезагрузите страницу.";
        } else if (error.name === 'NotSupportedError') {
          userFriendlyErrorMessage = "Ваш браузер не поддерживает доступ к микрофону. Обновите Safari до последней версии или используйте другой браузер.";
        } else {
          userFriendlyErrorMessage = `Неизвестная ошибка доступа к микрофону на iOS: ${error.message || 'Без описания'}. Рекомендуем: 1) Перезагрузить iPhone 2) Очистить данные Safari 3) Попробовать в приватном режиме.`;
        }
      } else {
        // Generic error handling for other platforms
        if (error.name === 'NotAllowedError') {
          userFriendlyErrorMessage = "Доступ к микрофону заблокирован браузером. В адресной строке браузера нажмите на 🔒 (замочек) и разрешите доступ к микрофону.";
        } else if (error.name === 'NotFoundError') {
          userFriendlyErrorMessage = "Микрофон не найден. Проверьте подключение микрофона и настройки звука.";
        } else if (error.name === 'NotReadableError') {
          userFriendlyErrorMessage = "Микрофон занят другим приложением или вкладкой. Закройте другие приложения.";
        } else if (error.name === 'SecurityError') {
          userFriendlyErrorMessage = "Требуется защищенное соединение (HTTPS) для доступа к микрофону.";
        } else {
          userFriendlyErrorMessage = `Ошибка доступа к микрофону: ${error.message || 'Неизвестная ошибка'}. Попробуйте перезагрузить страницу.`;
        }
      }

      onError?.(userFriendlyErrorMessage);
    }
  }, [
    deviceProfile, getTranscriptionStrategy, shouldForceOpenAI,
    audioCapture, vad, textProcessor, ttsGuard,
    onError, onInterruption, addDebugLog, startMobileTranscriptionTimer
  ]);

  // --- TTS Control ---

  // Ref для browserSTT, чтобы избежать циклических зависимостей
  const browserSTTRef = useRef<any>(null);

  const safeStart = useCallback((reason: string) => {
    if (!shouldListenRef.current) return;
    if (isListeningRef.current) return;
    if (startInFlightRef.current) return;

    startInFlightRef.current = true;

    setTimeout(() => {
      try {
        browserSTTRef.current?.start();
        addDebugLog(`[STT] start() OK (${reason})`);
      } catch (e: any) {
        if (e?.name === "InvalidStateError") {
          // это НЕ ошибка в нашем флоу — просто уже запущено
          isListeningRef.current = true;
          addDebugLog(`[STT] start() skipped: already started (${reason})`);
        } else {
          addDebugLog(`[STT] start() FAIL (${reason}): ${e?.name} ${e?.message || e}`);
        }
      } finally {
        startInFlightRef.current = false;
      }
    }, 150);
  }, [addDebugLog]);

  const browserSTT = useBrowserSTT(
    deviceProfile,
    (text, isFinal) => {
      if (isFinal) {
        const normalized = textProcessor.normalizeSTT(text);
        if (normalized) {
          addDebugLog(`[User] 🎤 Пользователь сказал: "${normalized}" (browser)`);
          onTranscriptionComplete(normalized, 'browser');
        }
      }
    },
    (error) => {
      addDebugLog(`[BrowserSTT] Error: ${error}`);
      onError?.(error);
    },
    onInterruption,
    addDebugLog,
    shouldListenRef,
    isListeningRef,
    isTTSActiveRef
  );

  // Сохраняем browserSTT в ref и обновляем safeStart
  React.useEffect(() => {
    browserSTTRef.current = browserSTT;
    if (browserSTT && (browserSTT as any).safeStartRef) {
      (browserSTT as any).safeStartRef.current = safeStart;
    }
  }, [browserSTT, safeStart]);

  const pauseRecordingForTTS = useCallback(() => {
    shouldListenRef.current = false;
    ttsGuard.setTTSActive(true, Date.now());

    // Stop volume monitoring
    vad.stopVolumeMonitoring();

    // P0-2: В OpenAI режиме - останавливаем таймер и паузим запись
    if (transcriptionMode === 'openai') {
      stopMobileTranscriptionTimer();
      audioCapture.pauseRecording();
      addDebugLog(`[TTS] OpenAI mode: Timer stopped, recording paused`);
    }

    // Stop browser STT if active - жесткая остановка через abort
    if (transcriptionMode === 'browser') {
      try {
        browserSTT.abort(); // критично: abort вместо pause
        addDebugLog("[STT] abort() for TTS");
      } catch (e) {
        addDebugLog(`[STT] abort() error: ${e}`);
      }
    }
  }, [ttsGuard, audioCapture, vad, browserSTT, transcriptionMode, stopMobileTranscriptionTimer, addDebugLog]);

  const resumeRecordingAfterTTS = useCallback(() => {
    const resumeDelay = ttsGuard.getResumeDelay();
    addDebugLog(`[TTS] Resume called, delay=${resumeDelay}ms`);

    window.setTimeout(async () => {
      ttsGuard.setTTSActive(false, Date.now());

      // P0-2: Restart volume monitoring
      if (audioCapture.state.audioStream) {
        vad.startVolumeMonitoring(audioCapture.state.audioStream, onInterruption);
      }

      // P0-2: OpenAI mode - resume вместо restart
      if (transcriptionMode === 'openai') {
        // Основной путь: resume вместо restart
        if (audioCapture.state.isRecording && audioCapture.state.isPaused) {
          audioCapture.resumeRecording();
          addDebugLog(`[TTS] Recorder resumed`);
        } else if (!audioCapture.state.isRecording && audioCapture.state.audioStream) {
          // Фоллбек: если recorder действительно остановился
          try {
            await audioCapture.startRecording(audioCapture.state.audioStream);
            addDebugLog(`[TTS] Recorder restarted (was not recording)`);
          } catch (e) {
            addDebugLog(`[TTS] Recorder restart failed: ${e}`);
          }
        }

        // Перезапустить таймер если нужно
        if (!mobileTranscriptionTimerRef.current) {
          startMobileTranscriptionTimer();
          addDebugLog(`[TTS] Timer restarted`);
        }
      }

      // Browser mode - использовать safeStart вместо resume
      if (transcriptionMode === 'browser') {
        window.setTimeout(() => {
          shouldListenRef.current = true;
          safeStart("resume-after-tts");
        }, resumeDelay + (deviceProfile.isIOS ? 500 : 0));
      }
    }, resumeDelay);
  }, [
    ttsGuard, audioCapture, vad,
    transcriptionMode, onInterruption, addDebugLog,
    deviceProfile.isIOS, startMobileTranscriptionTimer, safeStart
  ]);

  // --- Cleanup ---
  const cleanup = useCallback((resetMicrophoneState: boolean = true) => {
    const callStack = new Error().stack;
    const caller = callStack?.split('\n')[2]?.trim() || 'unknown';
    addDebugLog(`[Transcription] 🧹 Cleanup called (resetMic: ${resetMicrophoneState}) - Called from: ${caller}`);

    try {
      // Safe cleanup - check if functions exist before calling
      if (mobileTranscriptionTimerRef.current) {
        clearInterval(mobileTranscriptionTimerRef.current);
        mobileTranscriptionTimerRef.current = null;
      }

      // Stop audio stream if it exists
      if (audioCapture?.state?.audioStream) {
        audioCapture.state.audioStream.getTracks().forEach(track => {
          try { track.stop(); } catch (e) { /* ignore */ }
        });
      }

      // Reset basic state
      setTranscriptionStatus(null);
      setTranscriptionMode('browser');

      // Only reset microphone access if explicitly requested
      if (resetMicrophoneState) {
        setMicrophoneAccessGranted(false);
      }

      addDebugLog(`[Transcription] 🧹 Cleanup completed successfully`);
    } catch (error) {
      addDebugLog(`[Transcription] Cleanup error (non-critical): ${error}`);
    }
  }, [addDebugLog]); // Only depend on addDebugLog

  // Cleanup on unmount - only when component actually unmounts
  useEffect(() => {
    return () => cleanup(true); // Full cleanup on unmount
  }, []); // Remove cleanup dependency to prevent excessive calls

  // Manual microphone access test for troubleshooting
  const testMicrophoneAccess = useCallback(async () => {
    try {
      addDebugLog(`[Mic Test] Manual microphone access test starting...`);

      const testStream = await navigator.mediaDevices.getUserMedia({
        audio: deviceProfile.isIOS ? { echoCancellation: false } : { echoCancellation: true }
      });

      const tracks = testStream.getAudioTracks();
      addDebugLog(`[Mic Test] ✅ Access successful | Tracks: ${tracks.length}`);

      // Log track details
      tracks.forEach((track, index) => {
        addDebugLog(`[Mic Test Track ${index}] label: ${track.label}, enabled: ${track.enabled}, muted: ${track.muted}`);
      });

      // Clean up test stream
      testStream.getTracks().forEach(track => track.stop());

      return { success: true, tracks: tracks.length };
    } catch (error: any) {
      addDebugLog(`[Mic Test] ❌ Access failed: ${error.name} - ${error.message}`);
      return { success: false, error: error.name, message: error.message };
    }
  }, [deviceProfile.isIOS, addDebugLog]);

  return {
    initializeRecognition,
    cleanup: (resetMicrophoneState = true) => cleanup(resetMicrophoneState),
    transcriptionStatus,
    microphoneAccessGranted,
    microphonePermissionStatus,
    isIOS: deviceProfile.isIOS,
    forceOpenAI: shouldForceOpenAI(deviceProfile),
    transcriptionMode,
    stopRecognition: browserSTT.stop,
    startRecognition: browserSTT.start,
    pauseRecordingForTTS,
    resumeRecordingAfterTTS,
    testMicrophoneAccess
  };
};
