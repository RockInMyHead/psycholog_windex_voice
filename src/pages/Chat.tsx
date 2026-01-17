import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Send, Mic, Square, Loader2, Volume2, VolumeX, Plus } from "lucide-react";
import Navigation from "@/components/Navigation";
import { userApi, chatApi, memoryApi, walletApi, audioApi, subscriptionApi } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
// AI calls handled by backend
import { useAudioRecorder } from "@/hooks/useAudioRecorder";

interface Message {
  id: string;
  text: string;
  sender: "user" | "assistant";
  timestamp: Date;
}

const Chat = () => {
  // Session constants
  const SESSION_DURATION_SECONDS = 1800; // 30 minutes
  const SESSION_WARNING_SECONDS = 1500; // 25 minutes (5 minutes before end)

  const { user: authUser } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [user, setUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isProcessingAudio, setIsProcessingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [sessionDuration, setSessionDuration] = useState(0);
  const [sessionWarningShown, setSessionWarningShown] = useState(false);
  const messagesRef = useRef<Message[]>([]);
  const memoryRef = useRef<string>("");
  const sessionTimerRef = useRef<number | null>(null);
  const {
    isRecording,
    startRecording,
    stopRecording,
    requestPermission,
    hasPermission,
  } = useAudioRecorder();

  const getUserCredentials = () => {
    if (authUser?.email) {
      // Authenticated user - use real credentials
      return {
        email: authUser?.email,
        name: authUser.name ?? authUser.email
      };
    } else {
      // Anonymous user - generate unique identifier based on browser fingerprint
      const fingerprint = navigator.userAgent + navigator.language + screen.width + screen.height;
      const uniqueId = btoa(fingerprint).replace(/[^a-zA-Z0-9]/g, '').substring(0, 32);
      return {
        email: `anonymous_${uniqueId}@zenmindmate.com`,
        name: 'Анонимный пользователь'
      };
    }
  };

  useEffect(() => {
    initializeChat();
  }, [authUser]);

  const handleNewChat = async () => {
    try {
      if (!user) return;

      // Создаем новую сессию
      const session = await chatApi.createChatSession(user.id, 'Новая сессия');

      // Обновляем текущую сессию
      setCurrentSessionId(session.id);

      // Очищаем сообщения
      setMessages([]);
      messagesRef.current = [];

      // Очищаем память
      memoryRef.current = "";

      // Останавливаем все активные процессы
      stopSpeaking();

      console.log('New chat session created:', session.id);
    } catch (error) {
      console.error('Error creating new chat:', error);
    }
  };

  const initializeChat = async () => {
    try {
      setLoading(true);

      // Get or create user
      const { email, name } = getUserCredentials();
      const userData = await userApi.getOrCreateUser(email, name);
      setUser(userData);

      // Check chat subscription access
      try {
        const chatAccessCheck = await subscriptionApi.checkChatAccess(userData.id);
        if (!chatAccessCheck.allowed) {
          console.log('Chat access denied:', chatAccessCheck.reason);
          // Redirect to subscription page if no access
          window.location.href = '/subscription?reason=chat_required';
          return;
        }
      } catch (error) {
        console.warn('Error checking chat access:', error);
        // Continue anyway in case of error
      }

      const existingMemory = await memoryApi.getMemory(userData.id, "chat");
      memoryRef.current = existingMemory ?? "";

      // Try to find existing chat sessions
      let sessionId;
      try {
        const sessionsResponse = await chatApi.getUserChatSessions(userData.id, 1, 0);
        if (sessionsResponse.sessions && sessionsResponse.sessions.length > 0) {
          // Use the most recent session
          const latestSession = sessionsResponse.sessions[0];
          sessionId = latestSession.sessionId || latestSession.id;
          setCurrentSessionId(sessionId);
          console.log('Using existing chat session:', sessionId);
        }
      } catch (error) {
        console.warn('Error getting user sessions, will create new one:', error);
      }

      // If no existing session found, create new one
      if (!sessionId) {
        const session = await chatApi.createChatSession(userData.id, 'Новая сессия');
        sessionId = session.sessionId || session.id;
        setCurrentSessionId(sessionId);

        // Add initial bot message only for new sessions
        await chatApi.addChatMessage(
          sessionId,
          userData.id,
          "Здравствуйте. Я Марк, психолог. Расскажите, что привело вас сюда?",
          "assistant"
        );

        console.log('Created new chat session:', sessionId);
      }

      // Load messages for the session
      await loadMessages(sessionId);

      // Запускаем таймер сессии
      startSessionTimer();

    } catch (error) {
      console.error('Error initializing chat:', error);
      // Error is logged, user will see loading state cleared
    } finally {
      setLoading(false);
    }
  };

  const startSessionTimer = () => {
    if (sessionTimerRef.current) {
      clearInterval(sessionTimerRef.current);
    }

    setSessionDuration(0);
    setSessionWarningShown(false);

    sessionTimerRef.current = window.setInterval(() => {
      setSessionDuration((prev) => {
        const next = prev + 1;

        // Предупреждение за 5 минут до конца
        if (!sessionWarningShown && next >= SESSION_WARNING_SECONDS) {
          setSessionWarningShown(true);
          generateSessionSummary();
        }

        // Завершение сессии через 30 минут
        if (next >= SESSION_DURATION_SECONDS) {
          endChatSession();
          return SESSION_DURATION_SECONDS;
        }

        return next;
      });
    }, 1000);
  };

  const stopBillingTimer = () => {
    if (billingTimerRef.current) {
      clearInterval(billingTimerRef.current);
      billingTimerRef.current = null;
    }
  };

  const generateSessionSummary = async () => {
    if (!user || !currentSessionId) return;

    try {
      setIsTyping(true);

      const summaryPrompt = `У нас осталось около пяти минут до конца нашей тридцатиминутной сессии. 
      
Задача:
1. Кратко подведи итоги: что мы обсудили, какие важные моменты всплыли
2. Отметь, что важного клиент для себя понял или осознал
3. Предложи конкретную тему для следующей встречи, основываясь на том, что осталось недообсужденным или требует более глубокой проработки

Говори от первого лица, естественно и по-человечески. Максимум три-четыре предложения.`;

      // Call backend to get AI summary and save it
      const result = await chatApi.addChatMessage(currentSessionId, user.id, summaryPrompt, "user");

      if (result.assistantMessage) {
        const botMessage: Message = {
          id: result.assistantMessage.id,
          text: result.assistantMessage.content,
          sender: "assistant",
          timestamp: new Date(result.assistantMessage.timestamp),
        };
        setMessages((prev) => [...prev, botMessage]);
      }

    } catch (error) {
      console.error('Error generating session summary:', error);
    } finally {
      setIsTyping(false);
    }
  };

  const endChatSession = async () => {
    if (sessionTimerRef.current) {
      clearInterval(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
    stopBillingTimer();

    if (currentSessionId) {
      try {
        await chatApi.endChatSession(currentSessionId);
      } catch (error) {
        console.error('Error ending chat session:', error);
      }
    }

    // Показываем сообщение о завершении сессии
    const endMessage: Message = {
      id: Date.now().toString(),
      text: "Наша сессия завершена (прошло 30 минут). Спасибо за доверие! Вы можете начать новую сессию в любое время.",
      sender: "assistant",
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, endMessage]);
  };

  // Очистка таймера и аудио при размонтировании
  useEffect(() => {
    return () => {
      if (sessionTimerRef.current) {
        clearInterval(sessionTimerRef.current);
      }
    };
  }, []);

  const loadMessages = async (sessionId: string) => {
    try {
      const data = await chatApi.getChatMessages(sessionId);
      // Backend returns { sessionId, messages: [] }
      const chatMessages = data.messages || [];
      const formattedMessages = chatMessages.map(msg => ({
        id: msg.id,
        text: msg.content,
        sender: msg.role as "user" | "assistant",
        timestamp: new Date(msg.timestamp),
      }));
      setMessages(formattedMessages);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const estimateTokens = (text: string) => {
    // Simple heuristic: ~4 chars per token
    const tokens = Math.max(1, Math.ceil(text.length / 4));
    return tokens;
  };

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const sendMessage = async (content: string) => {
    console.log('[Chat] sendMessage called with content:', content);
    console.log('[Chat] currentSessionId:', currentSessionId, 'user:', user);

    if (!content.trim() || !currentSessionId || !user) {
      console.log('[Chat] sendMessage blocked - missing required data');
      return;
    }

    // 1. Добавляем сообщение пользователя сразу в интерфейс
    const tempUserMsgId = `temp-user-${Date.now()}`;
    const userMsg: Message = {
      id: tempUserMsgId,
      text: content,
      sender: "user",
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMsg]);

    try {
      // Чат полностью бесплатный - убираем всю логику платежей

      // 1. Начинаем стриминг ответа ассистента
      setIsTyping(true);
      
      let assistantText = "";
      const assistantMsgId = `assistant-streaming-${Date.now()}`;
      let isFirstChunk = true;

      await chatApi.streamChatMessage(
        currentSessionId,
        user.id,
        content,
        (chunk) => {
          // Callback на каждый чанк
          if (isFirstChunk) {
            setIsTyping(false); // Прячем индикатор когда пошел первый текст
            
            // Создаем сообщение ассистента при получении первого чанка
            setMessages(prev => [...prev, {
              id: assistantMsgId,
              text: chunk,
              sender: "assistant",
              timestamp: new Date(),
            }]);
            
            assistantText = chunk;
            isFirstChunk = false;
          } else {
            assistantText += chunk;
            setMessages(prev => prev.map(msg =>
              msg.id === assistantMsgId ? { ...msg, text: assistantText } : msg
            ));
          }
        },
        async (data) => {
          // Callback по завершении
          
          // Обновляем временные ID на реальные из базы
          if (data.userMessage || data.assistantMessage) {
            setMessages(prev => prev.map(msg => {
              if (msg.id === tempUserMsgId && data.userMessage) {
                return { ...msg, id: data.userMessage.id };
              }
              if (msg.id === assistantMsgId && data.assistantMessage) {
                return { ...msg, id: data.assistantMessage.id, text: data.assistantMessage.content };
              }
              return msg;
            }));
          }

          // Чат бесплатный - платежи за ответы ассистента убраны

          // Update memory local reference
          memoryRef.current = `User: ${content}\nAssistant: ${botResponse}`;
          setIsTyping(false);
        },
        (error) => {
          console.error('[Chat] Streaming error:', error);
          setIsTyping(false);
        }
      );

    } catch (error) {
      console.error('Error sending message:', error);
      setBillingError("Ошибка при отправке сообщения. Попробуйте еще раз.");
      setIsTyping(false);
    }
  };

  const handleSend = async () => {
    const text = inputValue.trim();
    if (!text) return;

    // Check if chat is properly initialized
    if (!user || !currentSessionId || loading) {
      console.log('[Chat] Cannot send message - chat not initialized');
      return;
    }

    setInputValue("");
    await sendMessage(text);
  };

  const handleToggleRecording = async () => {
    try {
      setAudioError(null);
      console.log('[Voice] Toggle recording called, isRecording:', isRecording);

      if (!isRecording) {
        if (!hasPermission) {
          console.log('[Voice] Requesting microphone permission...');
          const allowed = await requestPermission();
          if (!allowed) {
            console.log('[Voice] Microphone permission denied');
            setAudioError("Требуется доступ к микрофону.");
            return;
          }
          console.log('[Voice] Microphone permission granted');
        }

        console.log('[Voice] Starting recording...');
        await startRecording();
      } else {
        setIsProcessingAudio(true);
        console.log('[Voice] Stopping recording and processing audio...');

        try {
          const audioBlob = await stopRecording();
          console.log('[Voice] Audio blob received, size:', audioBlob?.size);

          if (audioBlob && audioBlob.size > 0) {
            try {
              console.log('[Voice] Starting transcription...');
              
              const result = await audioApi.transcribe(audioBlob);
              const text = result.text.trim();
              console.log('[Voice] Server transcription result:', text);

              if (text.length > 0) {
                console.log('[Voice] Sending transcribed message:', text);
                // Check if chat is initialized before sending voice message
                if (user && currentSessionId && !loading) {
                  await sendMessage(text);
                  console.log('[Voice] Message sent successfully');
                } else {
                  console.log('[Voice] Cannot send voice message - chat not initialized');
                  setAudioError("Чат не инициализирован. Попробуйте перезагрузить страницу.");
                }
              } else {
                console.log('[Voice] Empty transcription result');
                setAudioError("Не удалось распознать речь. Попробуйте ещё раз или напишите текстом.");
              }
            } catch (error) {
              console.error('[Voice] Transcription error:', error);
              const errorMessage = error instanceof Error ? error.message : 'Unknown error';

              if (errorMessage.includes('401') || errorMessage.includes('403')) {
                setAudioError("Ошибка авторизации OpenAI API. Проверьте настройки.");
              } else if (errorMessage.includes('429')) {
                setAudioError("Превышен лимит запросов к OpenAI. Попробуйте позже.");
              } else if (errorMessage.includes('Connection') || errorMessage.includes('Network')) {
                setAudioError("Проблема с интернет-соединением. Проверьте подключение.");
              } else {
                setAudioError("Голосовое распознавание временно недоступно. Напишите сообщение текстом.");
              }
            }
          } else {
            console.log('[Voice] Audio blob is empty or invalid');
            setAudioError("Похоже, запись не содержит звука.");
          }
        } finally {
          setIsProcessingAudio(false);
        }
      }
    } catch (error) {
      console.error("[Voice] Audio recording error:", error);
      setAudioError("Не удалось получить доступ к микрофону.");
      setIsProcessingAudio(false);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const audioContextRef = useRef<AudioContext | null>(null);

  // Initialize audio context for iOS compatibility
  useEffect(() => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();

      // Resume audio context on user interaction (important for iOS)
      const resumeAudioContext = async () => {
        if (audioContextRef.current?.state === 'suspended') {
          await audioContextRef.current.resume();
        }
        setHasUserInteracted(true);
      };

      // Add event listeners for user interaction
      document.addEventListener('touchstart', resumeAudioContext, { once: true });
      document.addEventListener('click', resumeAudioContext, { once: true });

      return () => {
        document.removeEventListener('touchstart', resumeAudioContext);
        document.removeEventListener('click', resumeAudioContext);
      };
    } catch (error) {
      console.error('[Chat TTS] Failed to initialize audio context:', error);
    }
  }, []);
  // Для TTS воспроизведения в чате
  const chatAudioRef = useRef<HTMLAudioElement | null>(null);
  const chatAudioUrlRef = useRef<string | null>(null);
  const [ttsStatus, setTtsStatus] = useState<"idle" | "thinking" | "speaking">("idle");
  const [hasUserInteracted, setHasUserInteracted] = useState(false);

  const stopSpeaking = () => {
    if (chatAudioRef.current) {
      try {
        chatAudioRef.current.pause();
      } catch {
        // ignore
      }
      chatAudioRef.current = null;
    }
    if (chatAudioUrlRef.current) {
      URL.revokeObjectURL(chatAudioUrlRef.current);
      chatAudioUrlRef.current = null;
    }
    setSpeakingMessageId(null);
    setTtsStatus("idle");
  };

  const speakMessage = async (messageId: string, text: string) => {
    console.log('[Chat TTS] speakMessage called for message:', messageId);

    if (speakingMessageId === messageId) {
      console.log('[Chat TTS] Stopping current playback');
      stopSpeaking();
      return;
    }

    // Stop any current playback
    stopSpeaking();

    try {
      setSpeakingMessageId(messageId);
      setTtsStatus("thinking");
      console.log('[Chat TTS] Starting speech synthesis');

      // Get audio buffer from backend (с fallback системой)
      console.log('[Chat TTS] Requesting TTS synthesis...');
      const audioResult = await audioApi.synthesizeSpeech(text, {
        model: 'silero_ru',
        voice: 'eugene',
        speed: 1.0,
        emotion: 'neutral'
      });
      console.log('[Chat TTS] Received audio buffer, size:', audioResult.buffer.byteLength, 'type:', audioResult.type);

      // Create blob from array buffer with correct MIME type
      // Может быть WAV (Universal TTS) или MP3 (OpenAI TTS fallback)
      const blob = new Blob([audioResult.buffer], { type: audioResult.type });
      const url = URL.createObjectURL(blob);

      console.log('[Chat TTS] Created audio URL:', url);

      // Use HTML5 Audio for playback (more reliable than Web Audio API)
      const audio = new Audio(url);
      chatAudioRef.current = audio;
      chatAudioUrlRef.current = url;
      audio.volume = 1.0; // Maximum volume

      console.log('[Chat TTS] Audio element created, volume:', audio.volume);

      audio.onended = () => {
        console.log('[Chat TTS] Playback ended');
        stopSpeaking();
      };

      audio.onerror = (e) => {
        console.error('[Chat TTS] Audio playback error:', e);
        // Try fallback approach for iOS
        handleIOSAudioError(messageId, text);
      };

      // Detect iOS for special handling
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

      // iOS specific handling - check if we need user interaction
      if (isIOS) {
        console.log('[Chat TTS] iOS detected, user interacted:', hasUserInteracted);

        // Check if audio context is suspended (common on iOS)
        if (audioContextRef.current?.state === 'suspended') {
          console.log('[Chat TTS] Audio context suspended, resuming...');
          await audioContextRef.current.resume();
        }

        try {
          console.log('[Chat TTS] Starting playback on iOS...');
          await audio.play();
          setTtsStatus("speaking");
          console.log('[Chat TTS] Playback started successfully on iOS');
        } catch (playError) {
          console.error('[Chat TTS] iOS playback failed:', playError);

          if (!hasUserInteracted) {
            alert('Нажмите на экран и попробуйте озвучку снова');
          } else {
            alert('Ошибка воспроизведения звука. Попробуйте перезагрузить страницу');
          }
          stopSpeaking();
        }
      } else {
        // Non-iOS devices
        console.log('[Chat TTS] Starting playback...');
        await audio.play();
        setTtsStatus("speaking");
        console.log('[Chat TTS] Playback started successfully');
      }

    } catch (error) {
      console.error('[Chat TTS] Error speaking message:', error);
      setSpeakingMessageId(null);
      setTtsStatus("idle");
    }
  };

  // Fallback function for TTS issues - uses Web Speech API as backup
  const handleIOSAudioError = async (messageId: string, text: string) => {
    console.log('[Chat TTS] Attempting fallback TTS method');

    try {
      // Try Web Speech API as fallback
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'ru-RU';
        utterance.rate = 0.8; // Slower for better understanding

        utterance.onstart = () => {
          console.log('[Chat TTS] Fallback speech started');
          setTtsStatus("speaking");
        };

        utterance.onend = () => {
          console.log('[Chat TTS] Fallback speech ended');
          stopSpeaking();
        };

        utterance.onerror = (event) => {
          console.error('[Chat TTS] Fallback speech failed:', event);
          stopSpeaking();
        };

        speechSynthesis.speak(utterance);
        chatAudioRef.current = utterance;
        console.log('[Chat TTS] Fallback speech synthesis started');
      } else {
        console.error('[Chat TTS] Web Speech API not available');
        stopSpeaking();
      }

    } catch (fallbackError) {
      console.error('[Chat TTS] Fallback TTS failed:', fallbackError);
      stopSpeaking();
    }
  };

  // Останавливаем TTS при уходе со страницы/размонтаже
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        stopSpeaking();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopSpeaking();
    };
  }, []);

  return (
    <div className="min-h-screen bg-calm-gradient">
      <Navigation />

      <div className="pt-16 px-4">
        <div className="w-full max-w-5xl mx-auto">
          {/* Header with New Chat button */}
          <div className="flex items-center justify-end mb-6">
            <Button
              onClick={handleNewChat}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Новый чат
            </Button>
          </div>

          <Card className="bg-card border-0 shadow-none animate-scale-in rounded-3xl">
            <div className="min-h-[calc(100vh-8rem)] flex flex-col">
              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {loading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-hero-gradient animate-pulse" />
                      <p className="text-muted-foreground">Загрузка чата...</p>
                    </div>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-hero-gradient" />
                      <p className="text-muted-foreground">Начните разговор</p>
                    </div>
                  </div>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex gap-3 animate-fade-in ${message.sender === "user" ? "flex-row-reverse" : ""
                        }`}
                    >
                      <div
                        className={`flex-1 max-w-[80%] p-4 rounded-3xl ${message.sender === "assistant"
                          ? "bg-muted/50 text-foreground"
                          : "bg-hero-gradient text-white shadow-soft"
                          }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex-1">
                            <p className="text-sm md:text-base leading-relaxed">{message.text}</p>
                            <span className="text-xs opacity-70 mt-2 block">
                              {message.timestamp.toLocaleTimeString("ru-RU", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          {message.sender === "assistant" && (
                            <Button
                              onClick={() => speakMessage(message.id, message.text)}
                              size="sm"
                              variant="ghost"
                              className={`shrink-0 h-8 w-8 p-0 hover:bg-muted ${speakingMessageId === message.id ? 'text-blue-500' : 'text-muted-foreground'
                                }`}
                              title={speakingMessageId === message.id ? "Остановить озвучку" : "Озвучить сообщение"}
                            >
                              {speakingMessageId === message.id ? (
                                ttsStatus === "thinking" ? (
                                  <span className="text-xs animate-pulse">Думаю</span>
                                ) : ttsStatus === "speaking" ? (
                                  <span className="text-xs">Говорю</span>
                                ) : (
                                <VolumeX className="w-4 h-4" />
                                )
                              ) : (
                                <Volume2 className="w-4 h-4" />
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}

                {/* Typing indicator */}
                {isTyping && (
                  <div className="flex gap-3 animate-fade-in">
                    <div className="flex-1 max-w-[80%] p-4 rounded-3xl bg-muted/50 text-foreground">
                      <div className="flex items-center gap-1">
                        <div className="flex gap-1">
                          <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                          <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                          <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                        </div>
                        <span className="text-sm text-muted-foreground ml-2">Марк печатает...</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Input Area */}
              <div className="border-t border-border p-4 md:p-6">
                <div className="flex gap-2">
                  <Input
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), handleSend())}
                    placeholder="Напишите ваше сообщение..."
                    className="flex-1 bg-background border-border"
                    disabled={loading || isTyping || isProcessingAudio}
                  />
                  <Button
                    onClick={inputValue.trim() ? handleSend : handleToggleRecording}
                    className="bg-hero-gradient hover:opacity-90 text-white shadow-medium"
                    size="icon"
                    disabled={
                      loading ||
                      isTyping ||
                      (isProcessingAudio && !inputValue.trim())
                    }
                    aria-label={
                      inputValue.trim()
                        ? "Отправить сообщение"
                        : isRecording
                          ? "Остановить запись"
                          : isProcessingAudio
                            ? "Обработка голосового сообщения"
                            : "Начать запись голосового сообщения"
                    }
                  >
                    {inputValue.trim() ? (
                      <Send className="w-5 h-5" />
                    ) : isProcessingAudio ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : isRecording ? (
                      <Square className="w-5 h-5" />
                    ) : (
                      <Mic className="w-5 h-5" />
                    )}
                  </Button>
                </div>
                {(isRecording || isProcessingAudio || audioError) && (
                  <div className="mt-3 text-xs text-muted-foreground flex items-center gap-2">
                    {isRecording && <span className="text-red-500 font-medium">Идёт запись...</span>}
                    {isProcessingAudio && <span>Обрабатываю голосовое сообщение...</span>}
                    {audioError && <span className="text-destructive">{audioError}</span>}
                  </div>
                )}

              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Chat;
