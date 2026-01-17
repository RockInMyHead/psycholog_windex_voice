const voiceSessionsRepo = require('./voice-sessions.repo');
const { ErrorCodes } = require('../../utils/errors');
const logger = require('../../logger');
const crypto = require('crypto');
// Используем axios для стабильных HTTP запросов
// const { fetch } = require('undici'); // Заменено на axios

// Конфигурация Voice Control
const VOICE_CONTROL_URL = process.env.VOICE_CONTROL_URL || 'http://localhost:8080';
const VOICE_CONTROL_API_KEY = process.env.VOICE_CONTROL_API_KEY || 'key-psych';

if (!VOICE_CONTROL_API_KEY) {
  throw new Error('VOICE_CONTROL_API_KEY is required');
}

// Диагностика переменных окружения
console.log("[VOICE] VOICE_CONTROL_URL=", VOICE_CONTROL_URL);
console.log("[VOICE] VOICE_CONTROL_API_KEY=", VOICE_CONTROL_API_KEY.slice(0, 5) + "***");

class VoiceSessionsService {
  /**
   * Нормализовать ws_url для сетевого доступа клиента
   * Формат: ws://HOST:PORT?token=... (БЕЗ /v1/voice/ws)
   */
  _buildPublicWsUrl() {
    const host = process.env.VOICE_WS_PUBLIC_HOST || '176.109.109.217';
    const port = process.env.VOICE_WS_PUBLIC_PORT || '2700';

    // Строго: ws://HOST:PORT (без пути)
    return `ws://${host}:${port}`;
  }

  /**
   * Создать новую voice-сессию через Voice API
   */
  async createVoiceSession(userId, agentId, metadata = {}) {
    try {
      logger.structuredLog('info', 'voice-sessions', 'Creating voice session', null, {
        userId,
        agentId,
        action: 'session_create_start'
      });

      // Шаг 1: Вызвать Voice API для создания сессии
      const voiceApiResponse = await this._callVoiceApiCreateSession(agentId, {
        user_id: userId,
        ...metadata
      });

      // Шаг 2: Нормализовать ws_url для внешнего доступа
      // Используем ws_url из ответа Voice API, если есть, иначе строим сами
      const wsUrl = voiceApiResponse.ws_url || this._buildPublicWsUrl();

      // Шаг 3: Сохранить сессию в локальной БД (временно отключено для тестирования)
      const sessionId = crypto.randomUUID();
      /*
      const sessionData = {
        id: sessionId,
        userId: userId,
        agentId: agentId,
        externalSessionId: voiceApiResponse.session_id || null,
        wsUrl: wsUrl,
        token: voiceApiResponse.token,
        expiresAt: Math.floor(new Date(voiceApiResponse.expires_at).getTime() / 1000),
        status: 'active',
        startedAt: Math.floor(Date.now() / 1000),
        endedAt: null,
        metadata: metadata ? JSON.stringify(metadata) : null,
        createdAt: Math.floor(Date.now() / 1000),
        updatedAt: Math.floor(Date.now() / 1000)
      };

      await voiceSessionsRepo.create(sessionData);
      */

      logger.structuredLog('info', 'voice-sessions', 'Voice session created successfully (mock)', null, {
        sessionId,
        userId,
        agentId,
        action: 'session_created'
      });

      return {
        id: sessionId,
        external_session_id: voiceApiResponse.session_id,
        agent_id: agentId,
        ws_url: wsUrl,
        token: voiceApiResponse.token,
        expires_at: voiceApiResponse.expires_at,
        status: 'active'
      };
    } catch (error) {
      logger.structuredLog('error', 'voice-sessions', 'Failed to create voice session', null, {
        userId,
        agentId,
        error: error.message,
        action: 'session_create_failed'
      });
      throw error;
    }
  }

  /**
   * Завершить voice-сессию
   */
  async endVoiceSession(sessionId, metadata = {}) {
    try {
      const session = await voiceSessionsRepo.findById(sessionId);
      if (!session) {
        throw new Error('Voice session not found');
      }

      // Если сессия еще активна, завершить ее в Voice API
      if (session.status === 'active') {
        await this._callVoiceApiEndSession(session.externalSessionId);
      }

      // Обновить статус в локальной БД
      const endedSession = await voiceSessionsRepo.endSession(sessionId, JSON.stringify(metadata));

      logger.structuredLog('info', 'voice-sessions', 'Voice session ended', null, {
        sessionId,
        externalSessionId: session.externalSessionId,
        userId: session.userId,
        agentId: session.agentId,
        action: 'session_ended'
      });

      return {
        id: endedSession.id,
        external_session_id: endedSession.externalSessionId,
        status: endedSession.status,
        ended_at: endedSession.endedAt
      };
    } catch (error) {
      logger.structuredLog('error', 'voice-sessions', 'Failed to end voice session', null, {
        sessionId,
        error: error.message,
        action: 'session_end_failed'
      });
      throw error;
    }
  }

  /**
   * Получить voice-сессию по ID
   */
  async getVoiceSession(sessionId) {
    const session = await voiceSessionsRepo.findById(sessionId);

    if (!session) {
      return null;
    }

    return {
      id: session.id,
      user_id: session.userId,
      agent_id: session.agentId,
      external_session_id: session.externalSessionId,
      ws_url: session.wsUrl,
      token: session.token,
      expires_at: session.expiresAt,
      status: session.status,
      started_at: session.startedAt,
      ended_at: session.endedAt,
      metadata: session.metadata ? JSON.parse(session.metadata) : null,
      created_at: session.createdAt
    };
  }

  /**
   * Получить активные сессии пользователя
   */
  async getActiveUserSessions(userId) {
    const sessions = await voiceSessionsRepo.findActiveByUserId(userId);

    return sessions.map(session => ({
      id: session.id,
      agent_id: session.agentId,
      external_session_id: session.externalSessionId,
      ws_url: session.wsUrl,
      token: session.token,
      expires_at: session.expiresAt,
      status: session.status,
      started_at: session.startedAt
    }));
  }

  /**
   * Проверить токен сессии
   */
  async validateSessionToken(sessionId, token) {
    const session = await voiceSessionsRepo.findById(sessionId);

    if (!session) {
      return false;
    }

    // Проверить токен и срок действия
    return session.token === token &&
           session.status === 'active' &&
           new Date(session.expiresAt) > new Date();
  }

  /**
   * Обновить статус сессии
   */
  async updateSessionStatus(sessionId, status, metadata = {}) {
    const session = await voiceSessionsRepo.updateStatus(sessionId, status, JSON.stringify(metadata));

    if (!session) {
      throw new Error('Voice session not found');
    }

    logger.structuredLog('info', 'voice-sessions', 'Voice session status updated', null, {
      sessionId,
      status,
      userId: session.userId,
      agentId: session.agentId,
      action: 'status_updated'
    });

    return session;
  }

  /**
   * Вызвать Voice API для создания сессии
   */
  async _callVoiceApiCreateSession(agentId, metadata = {}) {
    const url = `${VOICE_CONTROL_URL}/v1/voice/sessions`;
    
    if (!agentId || typeof agentId !== 'string') {
      throw new Error(`Invalid agentId: ${agentId}`);
    }
    
    console.log('[VOICE] Calling Voice API:', {
      url,
      VOICE_CONTROL_URL,
      agentId,
      hasApiKey: !!VOICE_CONTROL_API_KEY
    });
    
    try {
      const axios = require('axios');
      const requestBody = { agent_id: agentId };
      
      console.log('[VOICE API] Creating session with axios:', { url, agentId, body: requestBody });
      
      const response = await axios.post(url, requestBody, {
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': VOICE_CONTROL_API_KEY,
        },
        timeout: 10000,
        validateStatus: (status) => status < 500,
      });
      
      console.log('[VOICE API RAW RESPONSE]', {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        data: response.data
      });
      
      if (response.status >= 400) {
        const errorData = response.data || {};
        const errorMsg = `Voice API error ${response.status}: ${JSON.stringify(errorData)}`;
        console.error('[VOICE API ERROR]', errorMsg);
        throw new Error(errorMsg);
      }
      
      const data = response.data;
      if (!data.session_id || !data.token) {
        console.error('[VOICE API] Missing required fields in response:', data);
        throw new Error(`Voice API response missing required fields: ${JSON.stringify(data)}`);
      }
      
      console.log('[VOICE API] Session created successfully:', {
        session_id: data.session_id,
        has_token: !!data.token,
        has_ws_url: !!data.ws_url,
        expires_at: data.expires_at
      });
      
      return data;
    } catch (error) {
      if (error.code === 'ECONNREFUSED') {
        const networkError = new Error(`Voice API connection refused: ${url}. Check if Voice API is running and accessible.`);
        networkError.code = 'ECONNREFUSED';
        logger.structuredLog('error', 'voice-sessions', 'Voice API connection refused', null, {
          url,
          agentId,
          error: networkError.message
        });
        throw networkError;
      } else if (error.code === 'ETIMEDOUT' || error.message.includes('timeout')) {
        const timeoutError = new Error(`Voice API connection timeout: ${url}. Check network connectivity and firewall rules.`);
        timeoutError.code = 'ETIMEDOUT';
        logger.structuredLog('error', 'voice-sessions', 'Voice API connection timeout', null, {
          url,
          agentId,
          error: timeoutError.message
        });
        throw timeoutError;
      } else if (error.response) {
        const errorData = error.response.data || {};
        const errorMsg = `Voice API error ${error.response.status}: ${JSON.stringify(errorData)}`;
        logger.structuredLog('error', 'voice-sessions', 'Voice API HTTP error', null, {
          url,
          agentId,
          status: error.response.status,
          error: errorMsg
        });
        throw new Error(errorMsg);
      } else {
        logger.structuredLog('error', 'voice-sessions', 'Voice API call failed', null, {
          url,
          agentId,
          error: error.message,
          code: error.code,
          stack: error.stack
        });
        throw error;
      }
    }
  }

  /**
   * Вызвать Voice API для завершения сессии
   */
  async _callVoiceApiEndSession(externalSessionId) {
    const url = `${VOICE_CONTROL_URL}/v1/voice/sessions/${externalSessionId}`;

    try {
      const response = await fetch(url, {
        method: 'DELETE',
        headers: {
          'X-API-Key': VOICE_CONTROL_API_KEY,
        }
      });

      if (!response.ok) {
        logger.structuredLog('warn', 'voice-sessions', 'Failed to end session in Voice API', null, {
          externalSessionId,
          status: response.status
        });
      }
    } catch (error) {
      logger.structuredLog('error', 'voice-sessions', 'Voice API end session failed', null, {
        externalSessionId,
        error: error.message
      });
    }
  }

  /**
   * Завершить сессию в Voice Control и получить summary
   */
  async callVoiceControlEndSession(externalSessionId) {
    const url = `${VOICE_CONTROL_URL}/v1/voice/sessions/${encodeURIComponent(externalSessionId)}/end`;

    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': VOICE_CONTROL_API_KEY,
      },
      body: JSON.stringify({}),
    });

    const text = await resp.text();
    let data = null;
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }

    if (!resp.ok) {
      const err = new Error(`VoiceControl end session failed: HTTP ${resp.status} ${text}`);
      err.status = resp.status;
      err.data = data;
      throw err;
    }

    return data; // ожидаем { summary: "..." }
  }

  /**
   * Завершить voice-сессию с получением summary
   */
  async endVoiceSession(userId, sessionId, endReason = 'user_hangup') {
    const s = await voiceSessionsRepo.findByIdForUser(sessionId, userId);
    if (!s) {
      const e = new Error('Voice session not found');
      e.status = 404;
      throw e;
    }

    // ID внешней сессии (в Voice Control)
    const externalSessionId = s.externalSessionId || s.external_session_id;
    if (!externalSessionId) {
      // Если у нас ещё не прокинут externalSessionId — всё равно закроем локально, summary пустой
      logger.structuredLog?.('warn', 'voice-sessions', 'No externalSessionId, ending locally', null, { sessionId, userId });
      const now = Date.now();
      await voiceSessionsRepo.endSession(sessionId, userId, {
        status: 'completed',
        endedAt: now,
        updatedAt: now,
        summary: '',
        endReason,
      });
      return { sessionId, summary: '' };
    }

    let summary = '';
    try {
      const vc = await this.callVoiceControlEndSession(externalSessionId);
      summary = (vc && typeof vc.summary === 'string') ? vc.summary : '';
    } catch (err) {
      // Не валим завершение звонка из-за внешней ошибки — фиксируем локально, summary пустой
      logger.structuredLog?.('error', 'voice-sessions', 'VoiceControl end failed', err, { sessionId, externalSessionId, userId });
      summary = '';
    }

    const now = Date.now();
    await voiceSessionsRepo.endSession(sessionId, userId, {
      status: 'completed',
      endedAt: now,
      updatedAt: now,
      summary,
      endReason,
    });

    return { sessionId, summary };
  }

  /**
   * Очистить истекшие сессии
   */
  async cleanupExpiredSessions() {
    const deletedCount = await voiceSessionsRepo.deleteExpired();

    if (deletedCount > 0) {
      logger.structuredLog('info', 'voice-sessions', 'Expired sessions cleaned up', null, {
        deletedCount,
        action: 'cleanup_expired'
      });
    }

    return deletedCount;
  }
}

module.exports = new VoiceSessionsService();