const chatRepo = require('./chat.repo');
const memoryService = require('../memory/memory.service');
const { withTransaction, toTimestamp, db, createId } = require('../../db');
const { chatMessages } = require('../../db/schema');
const { ErrorCodes } = require('../../utils/errors');
const metrics = require('../../metrics');
const logger = require('../../logger');

// Импортируем OpenAI клиент
const OpenAI = require('openai');
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Параметры политики контекста
const CONTEXT_POLICY = {
  N_LAST_MESSAGES: 10,
  MAX_TOKENS: 1200, // Увеличиваем для лимита 4000 символов
  TEMPERATURE: 0.7,
  MAX_MEMORY_LENGTH: 10000
};

/**
 * Создает системный промпт для психолога Марка
 */
function buildPsychologistPrompt(userProfile, memory = '') {
  let prompt = `Ты - Марк, профессиональный психолог с 15-летним опытом работы.
Твоя специализация - когнитивно-поведенческая терапия и методы Михаила Лабковского.

ОСНОВНЫЕ ПРИНЦИПЫ:
1. Эмпатия и поддержка - всегда на стороне клиента
2. Конкретные вопросы вместо общих советов
3. Фокус на чувствах и мыслях здесь и сейчас
4. Избегай диагностики - ты не ставишь диагнозы
5. Предлагай инструменты самопомощи

СТИЛЬ ОБЩЕНИЯ:
- Теплый и заботливый тон
- Используй имя собеседника
- Задавай уточняющие вопросы
- Предлагай практические упражнения
- Подводи к самостоятельным выводам

НАЧНИ С ПРИВЕТСТВИЯ И ПРЕДЛОЖИ РАССКАЗАТЬ, ЧТО БЕСПОКОИТ.`;

  // Добавляем информацию о профиле пользователя
  if (userProfile) {
    const profileInfo = [];
    if (userProfile.personalityTraits) profileInfo.push(`Черты характера: ${userProfile.personalityTraits}`);
    if (userProfile.communicationStyle) profileInfo.push(`Стиль общения: ${userProfile.communicationStyle}`);
    if (userProfile.currentConcerns) profileInfo.push(`Текущие проблемы: ${userProfile.currentConcerns}`);
    if (userProfile.emotionalState) profileInfo.push(`Эмоциональное состояние: ${userProfile.emotionalState}`);

    if (profileInfo.length > 0) {
      prompt += `\n\nИНФОРМАЦИЯ О КЛИЕНТЕ:\n${profileInfo.join('\n')}`;
    }
  }

  // Добавляем память предыдущих разговоров
  if (memory && memory.trim()) {
    prompt += `\n\nИстория предыдущих разговоров:\n${memory}`;
  }

  return prompt;
}

/**
 * Chat Service - бизнес-логика чата
 * Последовательность операций и проверки
 */
class ChatService {
  /**
   * Создать новую сессию чата
   */
  async createSession(userId, title = null) {
    console.log('ChatService.createSession called:', { userId, title });
    try {
      const session = await chatRepo.createSession(db, { userId, title });
      console.log('chatRepo.createSession returned:', session);
      return session;
    } catch (error) {
      console.error('Error in createSession:', error);
      throw error;
    }
  }

  /**
   * Завершить сессию чата
   */
  async endSession(sessionId) {
    return withTransaction(async (tx) => {
      const session = await chatRepo.getSessionById(tx, sessionId);
    if (!session) {
      throw ErrorCodes.CHAT_SESSION_NOT_FOUND({ sessionId });
    }

    if (session.endedAt) {
      throw ErrorCodes.CHAT_SESSION_ALREADY_ENDED({ sessionId });
    }

      return await chatRepo.endSession(tx, sessionId);
    });
  }

  /**
   * Добавить сообщение в чат (атомарная операция)
   */
  async addMessage(sessionId, userId, content, role) {
    console.log('addMessage called:', { sessionId, userId, content: content.substring(0, 30), role });

    // Валидация
    if (!content || content.trim().length === 0) {
      throw ErrorCodes.INVALID_MESSAGE_CONTENT();
    }

    if (content.length > 2000) {
      throw ErrorCodes.MESSAGE_TOO_LONG(2000);
    }

    if (!['user', 'assistant'].includes(role)) {
      throw ErrorCodes.INVALID_MESSAGE_ROLE({ role });
    }

    // Временно без сохранения в БД
    const messageId = createId();

    const result = {
      id: messageId,
      sessionId,
      userId,
      content: content.trim(),
      role,
      timestamp: new Date(),
    };
    console.log('addMessage returning:', result);
    return result;
  }

  /**
   * Получить сообщения сессии
   */
  async getSessionMessages(sessionId, limit = 50) {
    return withTransaction(async (tx) => {
      const session = await chatRepo.getSessionById(tx, sessionId);
    if (!session) {
      throw ErrorCodes.CHAT_SESSION_NOT_FOUND({ sessionId });
    }

      return await chatRepo.getSessionMessages(tx, sessionId, limit);
    });
  }

  /**
   * Получить сессии пользователя
   */
  async getUserSessions(userId, limit = 20, offset = 0) {
    console.log('ChatService.getUserSessions called:', { userId, limit, offset });
    try {
      const result = await chatRepo.getUserSessions(db, userId, limit, offset);
      console.log('ChatService.getUserSessions returned:', result.length, 'sessions');
      return result;
    } catch (error) {
      console.error('Error in getUserSessions:', error);
      throw error;
    }
  }

  /**
   * Получить сессию по ID
   */
  async getSessionById(sessionId) {
    return withTransaction(async (tx) => {
      return await chatRepo.getSessionById(tx, sessionId);
    });
  }

  /**
   * Обработать сообщение пользователя и получить ответ ассистента
   */
  async processUserMessage(sessionId, userId, content, req = null) {
    console.log('=== PROCESS USER MESSAGE START ===');
    console.log('processUserMessage called:', { sessionId, userId, content: content.substring(0, 50) });

    // Шаг 1: Сохраняем сообщение пользователя
    console.log('Step 1: Saving user message...');
    const userMessage = await this.addMessage(sessionId, userId, content, 'user');
    console.log('User message saved:', userMessage.id);

    // Шаг 2: Генерируем ответ ассистента
    console.log('Step 2: Generating assistant response...');
    let assistantResponse;
    let aiDuration = 0;

    try {
      // Шаг 1: Сохраняем пользовательское сообщение
      console.log('Saving user message...');
      const userMessage = await this.addMessage(sessionId, userId, content, 'user');
      console.log('User message saved:', userMessage.id);

      // Используем настоящий OpenAI для генерации ответов
      console.log('Using OpenAI for response generation...');
      let assistantResponse;

      // Используем настоящий OpenAI через прокси
      console.log('Using OpenAI via proxy...');

      try {
        // Собираем контекст для OpenAI
        const context = [
          {
            role: 'system',
            content: `Ты - Марк, профессиональный психолог с 15-летним опытом работы. Ты специализируешься на когнитивно-поведенческой терапии и методах Михаила Лабковского.

ОСНОВНЫЕ ПРАВИЛА:
- Отвечай ТОЛЬКО на русском языке
- Будь максимально эмпатичным и supportive
- Задавай уточняющие вопросы для лучшего понимания проблемы
- Предлагай практические упражнения и техники
- Используй профессиональную психологическую терминологию, но объясняй сложные понятия
- Не давай медицинских диагнозов - только психологическую поддержку
- Отвечай подробно, но не многословно
- Адаптируй подход под конкретную проблему пользователя`
          },
          { role: 'user', content: content }
        ];

        // Вызываем OpenAI с таймаутом
      const aiStartTime = Date.now();
        console.log('Calling OpenAI API via proxy...');
        assistantResponse = await Promise.race([
          this.callLLM(context),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('OpenAI timeout')), 30000)
          )
        ]);
      const aiDuration = Date.now() - aiStartTime;
        console.log('OpenAI response received successfully via proxy, duration:', aiDuration + 'ms');

      } catch (aiError) {
        console.error('OpenAI error:', aiError.message);
        // Fallback ответ при ошибке OpenAI
        assistantResponse = "Извините, ИИ временно недоступен. Попробуйте позже или расскажите, что вас беспокоит.";
      }


      // Шаг 4: Сохраняем ответ ассистента
      const assistantMessage = await this.addMessage(sessionId, userId, assistantResponse, 'assistant');

      // Логируем ответ ассистента
      const aiDuration = 0; // Для шаблонных ответов
      logger.chat.aiResponse(req, sessionId, assistantResponse, aiDuration);
      metrics.incrementChatMessages('assistant');

      console.log('processUserMessage completed successfully');
      return {
        userMessage,
        assistantMessage
      };

    } catch (error) {
      console.error('processUserMessage error:', error);
      throw error;
    }
  }

  /**
   * Вызвать LLM со стримингом для получения ответа
   */
  async streamLLM(messages, onChunk) {
    console.log('streamLLM called with messages:', messages.length, 'messages');
    try {
      const fetch = require('node-fetch');
      const { HttpsProxyAgent } = require('https-proxy-agent');
      const proxyAgent = new HttpsProxyAgent('http://gZcAuu:sVXxpJ@45.147.180.108:8000');

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: 'gpt-4o',
          messages,
          stream: true,
          max_tokens: CONTEXT_POLICY.MAX_TOKENS || 1000,
          temperature: CONTEXT_POLICY.TEMPERATURE || 0.7,
        }),
        agent: proxyAgent
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenAI API error:', response.status, errorText);
        throw new Error(`OpenAI API error: ${response.status} ${errorText}`);
      }

      let fullContent = '';
      const stream = response.body;
      let buffer = '';
      const MAX_RESPONSE_LENGTH = 4000; // Максимальная длина ответа в символах

      return new Promise((resolve, reject) => {
        stream.on('data', (chunk) => {
          buffer += chunk.toString();
          const lines = buffer.split('\n');
          buffer = lines.pop() || ''; // Сохраняем последний (возможно неполный) кусок в буфер

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine || !trimmedLine.startsWith('data: ')) continue;

            const message = trimmedLine.replace(/^data: /, '').trim();
            if (message === '[DONE]') continue;

            try {
              const parsed = JSON.parse(message);
              const content = parsed.choices[0]?.delta?.content || '';
              if (content) {
                // Проверяем, не превысит ли добавление этого контента лимит
                if (fullContent.length + content.length > MAX_RESPONSE_LENGTH) {
                  // Если превысит, добавляем только часть контента до лимита
                  const remainingChars = MAX_RESPONSE_LENGTH - fullContent.length;
                  if (remainingChars > 0) {
                    const truncatedContent = content.substring(0, remainingChars);
                    fullContent += truncatedContent;
                    onChunk(truncatedContent);
                  }
                  // Завершаем стриминг
                  resolve(fullContent);
                  return;
                }

                fullContent += content;
                onChunk(content);
              }
            } catch (e) {
              // Ignore parse errors for incomplete chunks
            }
          }
        });

        stream.on('end', () => {
          // Обрабатываем остаток буфера если он есть
          if (buffer.trim().startsWith('data: ')) {
            const message = buffer.trim().replace(/^data: /, '').trim();
            if (message !== '[DONE]') {
              try {
                const parsed = JSON.parse(message);
                const content = parsed.choices[0]?.delta?.content || '';
                if (content) {
                  // Проверяем лимит и для остатка буфера
                  if (fullContent.length + content.length > MAX_RESPONSE_LENGTH) {
                    const remainingChars = MAX_RESPONSE_LENGTH - fullContent.length;
                    if (remainingChars > 0) {
                      const truncatedContent = content.substring(0, remainingChars);
                      fullContent += truncatedContent;
                      onChunk(truncatedContent);
                    }
                  } else {
                    fullContent += content;
                    onChunk(content);
                  }
                }
              } catch (e) {}
            }
          }
          resolve(fullContent);
        });
        stream.on('error', (err) => reject(err));
      });
    } catch (error) {
      console.error('LLM stream failed:', error.message);
      throw ErrorCodes.LLM_SERVICE_ERROR({ details: error.message });
    }
  }

  /**
   * Обработать сообщение пользователя со стримингом ответа
   */
  async processUserMessageStream(sessionId, userId, content, onChunk, req = null) {
    console.log('=== PROCESS USER MESSAGE STREAM START ===');
    
    // Шаг 1: Сохраняем сообщение пользователя
    const userMessage = await this.addMessage(sessionId, userId, content, 'user');

    // Шаг 2: Генерируем ответ ассистента со стримингом
    try {
      const context = [
        {
          role: 'system',
          content: `Ты - Марк, профессиональный психолог с 15-летним опытом работы. Ты специализируешься на когнитивно-поведенческой терапии и методах Михаила Лабковского.

ОСНОВНЫЕ ПРАВИЛА:
- Отвечай ТОЛЬКО на русском языке
- Будь максимально эмпатичным и supportive
- Задавай уточняющие вопросы для лучшего понимания проблемы
- Предлагай практические упражнения и техники
- Используй профессиональную психологическую терминологию, но объясняй сложные понятия
- Не давай медицинских диагнозов - только психологическую поддержку
- Отвечай подробно, но не многословно
- Адаптируй подход под конкретную проблему пользователя`
        },
        { role: 'user', content: content }
      ];

      const aiStartTime = Date.now();
      const assistantResponse = await this.streamLLM(context, onChunk);
      const aiDuration = Date.now() - aiStartTime;

      // Шаг 3: Сохраняем полный ответ ассистента в БД
      const assistantMessage = await this.addMessage(sessionId, userId, assistantResponse, 'assistant');

      // Логируем результат
      logger.chat.aiResponse(req, sessionId, assistantResponse, aiDuration);
      metrics.incrementChatMessages('assistant');

      return { userMessage, assistantMessage };
    } catch (error) {
      console.error('Streaming error:', error.message);
      onChunk("\n[Ошибка ИИ: Стриминг прерван]");
      throw error;
    }
  }

  /**
   * Собрать контекст для LLM
   */
  async buildLLMContext(userId, sessionId) {
    // Получаем профиль пользователя
    const userProfile = await this.getUserProfile(userId);

    // Получаем память чата
    const memory = await memoryService.getMemoryForContext(userId, 'chat', CONTEXT_POLICY.MAX_MEMORY_LENGTH);

    // Получаем последние N сообщений сессии
    const recentMessages = await withTransaction(async (tx) => {
      return await chatRepo.getSessionMessages(tx, sessionId, CONTEXT_POLICY.N_LAST_MESSAGES);
    });

    // Формируем системный промпт
    const systemPrompt = buildPsychologistPrompt(userProfile, memory);

    // Формируем историю сообщений для LLM
    const messages = [
      { role: 'system', content: systemPrompt },
      ...recentMessages.map(msg => ({
        role: msg.role,
        content: msg.content
      }))
    ];

    return messages;
  }

  /**
   * Вызвать LLM для получения ответа
   */
  async callLLM(messages) {
    console.log('callLLM called with messages:', messages.length, 'messages');
    try {
      console.log('Using curl via proxy...');
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);

      // Подготавливаем данные для запроса
      const requestData = {
        model: 'gpt-4o',
        messages,
        max_tokens: CONTEXT_POLICY.MAX_TOKENS || 1000,
        temperature: CONTEXT_POLICY.TEMPERATURE || 0.7,
      };

      const jsonData = JSON.stringify(requestData).replace(/'/g, "\\'");

      // Выполняем curl через прокси
      const curlCommand = `curl -s --max-time 30 -x http://gZcAuu:sVXxpJ@45.147.180.108:8000 -X POST https://api.openai.com/v1/chat/completions -H 'Content-Type: application/json' -H 'Authorization: Bearer ${process.env.OPENAI_API_KEY}' -d '${jsonData}'`;

      console.log('Executing curl command via proxy...');
      const { stdout, stderr } = await execAsync(curlCommand);

      if (stderr) {
        console.log('Curl stderr:', stderr);
      }

      const data = JSON.parse(stdout);
      console.log('OpenAI response received successfully via proxy');

      let responseContent = data.choices[0]?.message?.content || 'Извините, я не смог сформировать ответ.';

      console.log(`Original response length: ${responseContent.length} characters`);

      // Ограничиваем длину ответа до 4000 символов
      const MAX_RESPONSE_LENGTH = 4000;
      if (responseContent.length > MAX_RESPONSE_LENGTH) {
        responseContent = responseContent.substring(0, MAX_RESPONSE_LENGTH);
        console.log(`Response truncated to ${MAX_RESPONSE_LENGTH} characters`);
      } else {
        console.log(`Response length ${responseContent.length} is within limit (${MAX_RESPONSE_LENGTH})`);
      }

      return responseContent;
    } catch (error) {
      console.error('LLM call failed:', error.message);
      throw ErrorCodes.LLM_SERVICE_ERROR({ details: error.message });
    }
  }

  /**
   * Обработать голосовое сообщение (voice API)
   */
  async processVoiceMessage(sessionId, userId, content, req = null) {
    const startTime = Date.now();

    try {
      // Шаг 1: Сохраняем пользовательское сообщение
      const userMessage = await this.addMessage(sessionId, userId, content, 'user');

      // Логируем сообщение пользователя
      logger.chat.message(req, sessionId, content, 'user');
      metrics.incrementChatMessages('user');

      // Шаг 2: Собираем контекст для voice (упрощенный)
      const userProfile = await this.getUserProfile(userId);
      const voiceMemory = await memoryService.getMemory(userId, 'voice');
      const recentMessages = await chatRepo.getSessionMessages(null, sessionId, 3); // Меньше для voice

      // Шаг 3: Создаем voice-ориентированный промпт
      const systemPrompt = `Ты - психолог Марк. Веди естественный голосовой разговор.
${userProfile ? `О пользователе: ${userProfile.name || 'Пользователь'}` : ''}
${voiceMemory ? `Предыдущие разговоры: ${voiceMemory}` : ''}

Отвечай кратко и естественно, как в устном разговоре. Максимум 2-3 предложения.`;

      // Шаг 4: Собираем контекст
      const messages = [
        { role: 'system', content: systemPrompt },
        ...recentMessages.map(msg => ({ role: msg.role, content: msg.content })),
        { role: 'user', content: content }
      ];

      // Шаг 5: Вызываем LLM для voice ответа
      const aiResponseContent = await this.callLLM(messages);

      // Шаг 6: Сохраняем assistant сообщение
      const assistantMessage = await this.addMessage(sessionId, userId, aiResponseContent, 'assistant');

      // Логируем ответ ассистента
      logger.chat.aiResponse(req, sessionId, aiResponseContent, Date.now() - startTime);
      metrics.incrementChatMessages('assistant');

      // Шаг 7: Обновляем voice память
      const memoryContent = `User: ${content}\nAssistant: ${aiResponseContent}`;
      await memoryService.appendMemory(userId, 'voice', memoryContent);

      const totalDuration = Date.now() - startTime;
      logger.structuredLog('info', 'chat', 'Voice message processed', req, {
        sessionId,
        userId,
        totalDurationMs: totalDuration
      });

      return { assistantMessage: aiResponseContent };

    } catch (error) {
      const duration = Date.now() - startTime;

      logger.chat.error(req, error, sessionId);
      metrics.recordAiError('chat', error.code || 'unknown');

      throw error;
    }
  }

  /**
   * Получить профиль пользователя (заглушка, нужно реализовать userProfileService)
   */
  async getUserProfile(userId) {
    // TODO: Интегрировать с userProfileService из database.js
    // Пока возвращаем пустой профиль
    return {
      personalityTraits: null,
      communicationStyle: null,
      currentConcerns: null,
      emotionalState: null
    };
  }
}

module.exports = new ChatService();
