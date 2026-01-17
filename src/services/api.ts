// API service for client-side communication with server
const API_FALLBACK_ORIGIN =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_ORIGIN) ||
  'http://176.109.109.217';

// Always use relative paths when in browser - Vite proxy will handle it
const isDevelopment = typeof import.meta !== 'undefined' && import.meta.env?.DEV;

// For production builds, always use HTTP server
// In development, always use relative paths (proxy will handle)
const finalApiOrigin = isDevelopment
  ? '' // Use relative paths in development
  : API_FALLBACK_ORIGIN;

// Debug logs for development
if (typeof window !== 'undefined') {
  console.log('[API Service] Using local proxy for API calls');
  console.log('[API Service] Is development:', isDevelopment);
  console.log('[API Service] API_FALLBACK_ORIGIN:', API_FALLBACK_ORIGIN);
  console.log('[API Service] Final API origin:', finalApiOrigin);
}

// API versioning - backend doesn't use versioning, so we use /api directly
const API_BASE = '/api';
const API_PREFIX = API_BASE;

// Network timeout configurations
const NETWORK_TIMEOUTS = {
  GET: 15000,     // 15 seconds for GET requests
  POST: 20000,    // 20 seconds for POST requests (longer for AI/chat)
  PUT: 15000,     // 15 seconds for PUT requests
  DELETE: 10000,  // 10 seconds for DELETE requests
};

// Retry configuration
const RETRY_CONFIG = {
  GET: { retries: 2, backoffMs: 300 },
  POST: { retries: 0, backoffMs: 0 }, // No automatic retries for POST (idempotency concerns)
  PUT: { retries: 1, backoffMs: 500 },
  DELETE: { retries: 1, backoffMs: 500 },
};

function buildApiUrl(endpoint: string) {
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    return endpoint;
  }

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

  // In development (browser), use relative paths to leverage Vite proxy
  // In production (server-side), use full URL
  if (isDevelopment) {
    return `${API_PREFIX}${normalizedEndpoint}`;
  }

  // Always use full URL for consistency and to avoid URL parsing issues
  return `${finalApiOrigin}${API_PREFIX}${normalizedEndpoint}`;
}

// Sleep utility for retry backoff
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Enhanced API call with timeout, abort and retry support
async function apiCall(endpoint: string, options: RequestInit & {
  timeout?: number;
  retries?: number;
  backoffMs?: number;
  abortController?: AbortController;
} = {}) {
  const method = options.method || 'GET';
  const timeout = options.timeout || NETWORK_TIMEOUTS[method as keyof typeof NETWORK_TIMEOUTS] || 15000;
  const retries = options.retries ?? RETRY_CONFIG[method as keyof typeof RETRY_CONFIG]?.retries ?? 0;
  const backoffMs = options.backoffMs ?? RETRY_CONFIG[method as keyof typeof RETRY_CONFIG]?.backoffMs ?? 300;

  console.log(`[FRONTEND API] ${method} ${endpoint}`, {
    options: {
      method,
      body: options.body,
      headers: options.headers,
      timeout,
      retries
    }
  });

  let lastError: Error;
  const url = buildApiUrl(endpoint); // Define url outside try block for error logging

  for (let attempt = 0; attempt <= retries; attempt++) {
    const abortController = options.abortController || new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), timeout);

    try {
      const config: RequestInit = {
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        credentials: 'include', // Always include credentials for session cookies
        signal: abortController.signal,
        ...options,
      };

      // Ensure body is properly serialized if it's an object
      if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
        try {
          config.body = JSON.stringify(config.body);
        } catch (error) {
          console.error('Failed to serialize request body:', error);
          throw new Error('Cannot serialize request body - contains circular references');
        }
      }

      console.log(`[API] Attempt ${attempt + 1}/${retries + 1}:`, method, url);
      const response = await fetch(url, config);

      clearTimeout(timeoutId);

      // Get requestId from response headers for debugging
      const responseRequestId = response.headers.get('X-Request-Id');

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch {
          // If can't parse JSON, create error from status
          errorData = { error: { message: `HTTP ${response.status}: ${response.statusText}` } };
        }

        const error = new Error(
          errorData.error?.message || `API call failed: ${response.status} ${response.statusText}`
        ) as Error & {
          status: number;
          statusText: string;
          code?: string;
          details?: any;
          requestId?: string;
          isTimeout?: boolean;
          isAborted?: boolean;
        };
        error.status = response.status;
        error.statusText = response.statusText;
        error.code = errorData.error?.code;
        error.details = errorData.error?.details;
        error.requestId = errorData.requestId || responseRequestId;

        // Don't retry on client errors (4xx) except 408/429
        if (response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429) {
          console.error('[API] Client error, not retrying:', {
            status: error.status,
            code: error.code,
            message: error.message,
            requestId: error.requestId
          });
          throw error;
        }

        // Don't retry on authentication errors
        if (response.status === 401 || response.status === 403) {
          console.error('[API] Auth error, not retrying:', {
            status: error.status,
            code: error.code,
            message: error.message,
            requestId: error.requestId
          });
          throw error;
        }

        lastError = error;

        // If this is not the last attempt, wait and retry
        if (attempt < retries) {
          console.warn(`[API] Request failed, retrying in ${backoffMs * (attempt + 1)}ms...`);
          await sleep(backoffMs * (attempt + 1));
          continue;
        }

        console.error('[API] Error response after all retries:', {
          status: error.status,
          code: error.code,
          message: error.message,
          requestId: error.requestId,
          details: error.details
        });
        throw error;
      }

      if (response.status === 204) {
        console.log('[API] Success (204):', url);
        return null;
      }

      const result = await response.json();
      console.log('[API] Success:', url, result);

      // Handle new unified response format
      if (result && typeof result === 'object') {
        if (result.ok === false) {
          // Standardized error response
          const error = new Error(
            result.error?.message || 'API returned error'
          ) as Error & {
            status: number;
            code?: string;
            details?: any;
            requestId?: string;
          };
          error.status = 400; // Default status for API errors
          error.code = result.error?.code;
          error.details = result.error?.details;
          error.requestId = result.requestId || responseRequestId;
          console.error('[API] Standardized error:', {
            code: error.code,
            message: error.message,
            requestId: error.requestId,
            details: error.details
          });
          throw error;
        } else       if (result.ok === true) {
          // Standardized success response
          return result.data;
        }
      }

      // Fallback for old format or non-standard responses
      return result;

    } catch (error: any) {
      clearTimeout(timeoutId);

      // Handle AbortError (timeout or manual abort)
      if (error.name === 'AbortError') {
        const timeoutError = new Error(
          `Request ${method} ${endpoint} timed out after ${timeout}ms`
        ) as Error & {
          status: number;
          code?: string;
          isTimeout: boolean;
          isAborted: boolean;
        };
        timeoutError.status = 408;
        timeoutError.code = 'TIMEOUT';
        timeoutError.isTimeout = true;
        timeoutError.isAborted = true;

        lastError = timeoutError;

        // Don't retry timeouts
        console.error('[API] Request timeout:', endpoint, timeout);
        throw timeoutError;
      }

      // Handle network errors
      if (!navigator.onLine) {
        const offlineError = new Error(
          'No internet connection'
        ) as Error & {
          status: number;
          code?: string;
          isOffline: boolean;
        };
        offlineError.status = 0;
        offlineError.code = 'OFFLINE';
        offlineError.isOffline = true;

        console.error('[API] Offline error:', endpoint);
        throw offlineError;
      }

      lastError = error as Error;

      // If this is not the last attempt, wait and retry
      if (attempt < retries) {
        console.warn(`[API] Network error, retrying in ${backoffMs * (attempt + 1)}ms...`);
        await sleep(backoffMs * (attempt + 1));
        continue;
      }

      console.error('[API] Request failed after all retries:', url, error);
      throw error;
    }
  }

  throw lastError!;
}

// Auth service
export const authApi = {
  async register(email: string, password: string, name: string) {
    return await apiCall('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
      credentials: 'include', // Important for cookies
    });
  },

  async login(email: string, password: string) {
    return await apiCall('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      credentials: 'include', // Important for cookies
    });
  },

  async logout() {
    return await apiCall('/auth/logout', {
      method: 'POST',
      credentials: 'include', // Important for cookies
    });
  },

  async getSession() {
    return await apiCall('/auth/session', {
      method: 'GET',
      credentials: 'include', // Important for cookies
    });
  },
};

// User service
export const userApi = {
  async getOrCreateUser(email: string, name: string) {
    return await apiCall('/users', {
      method: 'POST',
      body: JSON.stringify({ email, name }),
    });
  },

  async getUser(userId: string) {
    return await apiCall(`/users/${userId}`);
  },

  async getUserByEmail(email: string) {
    try {
      return await apiCall(
        `/users/by-email?email=${encodeURIComponent(email)}`,
        {
          method: 'GET',
        }
      );
    } catch (error: unknown) {
      const status = (error as { status?: number })?.status;
      if (status === 404) {
        return null;
      }
      throw error;
    }
  },

  async updateUser(userId: string, data: Record<string, unknown>) {
    return await apiCall(`/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
};

// Chat service - с повышенными таймаутами для AI
export const chatApi = {
  async getUserChatSessions(userId: string, limit = 20, offset = 0) {
    return await apiCall(`/chat/users/${encodeURIComponent(userId)}/chat-sessions?limit=${limit}&offset=${offset}`);
  },

  async createChatSession(userId: string, title: string) {
    return await apiCall('/chat/sessions', {
      method: 'POST',
      timeout: 10000, // 10s для создания сессии
      body: JSON.stringify({ userId, title }),
    });
  },

  async endChatSession(sessionId: string) {
    return await apiCall(`/chat/sessions/${sessionId}/end`, {
      method: 'PUT',
      timeout: 8000, // 8s для завершения
    });
  },

  async addChatMessage(sessionId: string, userId: string, content: string, role: string) {
    return await apiCall('/chat/messages', {
      method: 'POST',
      timeout: 30000, // 30s для AI ответа
      retries: 0, // Не ретраим POST (idempotency)
      body: JSON.stringify({ sessionId, userId, content, role }),
    });
  },

  async getChatMessages(sessionId: string) {
    return await apiCall(`/chat/sessions/${sessionId}/messages`, {
      timeout: 12000, // 12s для загрузки истории
      retries: 2, // Ретраим GET
    });
  },

  async streamChatMessage(
    sessionId: string,
    userId: string,
    content: string,
    onChunk: (chunk: string) => void,
    onDone: (data: any) => void,
    onError: (error: any) => void
  ) {
    // Имитируем стриминг с помощью обычного POST запроса
    try {
      const result = await apiCall('/chat/messages', {
        method: 'POST',
        timeout: 30000,
        retries: 0,
        body: JSON.stringify({ sessionId, userId, content }),
      });

      // Имитируем стриминг - разбиваем ответ на символы и отправляем по одному
      if (result.assistantMessage) {
        const fullText = result.assistantMessage.content;
        const chars = fullText.split('');

        // Отправляем символы по одному с небольшой задержкой
        for (let i = 0; i < chars.length; i++) {
          setTimeout(() => {
            onChunk(chars[i]);
            if (i === chars.length - 1) {
              // Последний символ - отправляем done
              setTimeout(() => {
                onDone(result);
              }, 100);
            }
          }, i * 20); // 20ms задержка между символами
        }
      } else {
        onError(new Error('No assistant message received'));
      }

    } catch (error) {
      onError(error);
    }
  },

};

// Audio service
export const audioApi = {
  async transcribe(file: Blob, language = 'ru'): Promise<{ text: string }> {
    const formData = new FormData();
    formData.append('file', file, 'audio.webm');
    formData.append('language', language);

    return await apiCall('/audio/transcriptions', {
      method: 'POST',
      body: formData,
    });
  },

  async synthesizeSpeech(text: string, options: { voice?: string; format?: string; model?: string; emotion?: string } = {}): Promise<{ buffer: ArrayBuffer; type: string }> {
    const response = await fetch(buildApiUrl('/audio/speech'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text, ...options }),
    });

    if (!response.ok) {
      throw new Error(`Speech synthesis failed: ${response.status}`);
    }

    const buffer = await response.arrayBuffer();
    const contentType = response.headers.get('content-type') || 'audio/wav';

    return {
      buffer,
      type: contentType
    };
  },
};

// Audio call service
export const audioCallApi = {
  async createAudioCall(userId: string) {
    return await apiCall('/audio-calls', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  async endAudioCall(callId: string, duration: number, notes?: string) {
    return await apiCall(`/audio-calls/${callId}/end`, {
      method: 'PUT',
      body: JSON.stringify({ duration, notes }),
    });
  },

  async getUserAudioCalls(userId: string, limit = 10) {
    return await apiCall(`/users/${userId}/audio-calls?limit=${limit}`);
  },
};

// Meditation service
export const meditationApi = {
  async createMeditationSession(userId: string, meditationTitle: string, duration: number, rating?: number, notes?: string) {
    return await apiCall('/meditations', {
      method: 'POST',
      body: JSON.stringify({ userId, meditationTitle, duration, rating, notes }),
    });
  },

  async getUserMeditationSessions(userId: string, limit = 20) {
    return await apiCall(`/users/${userId}/meditations?limit=${limit}`);
  },

  async getUserMeditationStats(userId: string) {
    return await apiCall(`/users/${userId}/meditations/stats`);
  },
};

// Wallet service
export const walletApi = {
  async getWallet(userId: string) {
    return await apiCall(`/wallet?userId=${encodeURIComponent(userId)}`);
  },

  async topUp(userId: string, amountRub: number, meta?: Record<string, unknown>) {
    return await apiCall('/wallet/topup', {
      method: 'POST',
      body: JSON.stringify({ userId, amount: amountRub, meta }),
    });
  },

  async debit(userId: string, amountRub: number, reason?: string, idempotencyKey?: string) {
    return await apiCall('/wallet/debit', {
      method: 'POST',
      body: JSON.stringify({ userId, amount: amountRub, reason, idempotencyKey }),
    });
  },
};

// Quote service
export const quoteApi = {
  async getAllQuotes() {
    return await apiCall('/quotes');
  },

  async viewQuote(userId: string, quoteId: string, liked = false) {
    return await apiCall(`/quotes/${quoteId}/view`, {
      method: 'POST',
      body: JSON.stringify({ userId, liked }),
    });
  },

  async toggleQuoteLike(userId: string, quoteId: string) {
    console.log('[FRONTEND API] toggleQuoteLike called with:', { userId, quoteId });
    const result = await apiCall(`/quotes/${quoteId}/toggle-like`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
    console.log('[FRONTEND API] toggleQuoteLike result:', result);
    return result;
  },

  async getUserQuoteViews(userId: string, limit = 20) {
    return await apiCall(`/users/${userId}/quotes/views?limit=${limit}`);
  },

  async getUserQuoteStats(userId: string) {
    return await apiCall(`/users/${userId}/quotes/stats`);
  },

  async getUserLikedQuotes(userId: string, limit = 50) {
    return await apiCall(`/users/${userId}/quotes/liked?limit=${limit}`);
  },
};

// User stats service
export const userStatsApi = {
  async getUserStats(userId: string) {
    return await apiCall(`/users/${userId}/stats`);
  },
};

// Subscription service
export const subscriptionApi = {
  async createSubscription(userId: string, plan: string, yookassaPaymentId?: string) {
    return await apiCall('/subscriptions', {
      method: 'POST',
      body: JSON.stringify({ userId, plan, yookassaPaymentId }),
    });
  },

  async getUserSubscription(userId: string) {
    return await apiCall(`/users/${userId}/subscription`);
  },

  async getAudioSessionInfo(userId: string) {
    return await apiCall(`/users/${userId}/audio-session-info`);
  },

  async recordAudioSession(userId: string) {
    return await apiCall(`/users/${userId}/record-audio-session`, {
      method: 'POST',
    });
  },

  async getMeditationAccess(userId: string) {
    return await apiCall(`/users/${userId}/meditation-access`);
  },

  async getFreeSessionsInfo(userId: string) {
    return await apiCall(`/users/${userId}/free-sessions`);
  },

  async checkAudioAccess(userId: string) {
    return await apiCall(`/users/${userId}/audio-access`);
  },

  async checkChatAccess(userId: string) {
    return await apiCall(`/access/users/${userId}/chat-access`);
  },

  async checkMeditationAccess(userId: string) {
    return await apiCall(`/users/${userId}/meditation-access`);
  },

  async useAudioSession(userId: string) {
    return await apiCall(`/users/${userId}/use-audio-session`, {
      method: 'POST',
    });
  },

  async createFreeTrial(userId: string) {
    return await apiCall(`/users/${userId}/create-free-trial`, {
      method: 'POST',
    });
  },
};

// Memory service - работает с историей диалогов в БД
export const memoryApi = {
  async getMemory(userId: string, type: string): Promise<string> {
    try {
      const response = await apiCall(`/memory/${userId}/${type}`);
      return response.content || '';
    } catch (error) {
      console.error('Error getting memory:', error);
      return '';
    }
  },

  async setMemory(userId: string, type: string, content: string): Promise<string> {
    // Не используется - память сохраняется через appendMemory
    return content;
  },

  async appendMemory(userId: string, type: string, sessionId: string, userMessage: string, assistantMessage: string): Promise<string> {
    try {
      const content = `User: ${userMessage}\nAssistant: ${assistantMessage}`;
      const response = await apiCall(`/memory/${userId}/${type}/append`, {
        method: 'POST',
        body: JSON.stringify({ sessionId, content }),
      });
      return response.content || '';
    } catch (error) {
      console.error('Error appending memory:', error);
      return '';
    }
  },

  async clearMemory(userId: string, type: string): Promise<void> {
    try {
      await apiCall(`/memory/${userId}/${type}`, {
        method: 'DELETE',
      });
    } catch (error) {
      console.error('Error clearing memory:', error);
    }
  },
};

// User Profile service - структурированная память психолога
export interface UserProfile {
  id: string;
  userId: string;
  personalityTraits?: string;
  communicationStyle?: string;
  currentConcerns?: string;
  emotionalState?: string;
  stressTriggers?: string;
  interests?: string;
  dislikes?: string;
  values?: string;
  workLife?: string;
  relationships?: string;
  family?: string;
  health?: string;
  discussedTopics?: string;
  recurringThemes?: string;
  sessionCount: number;
  lastSessionDate?: number;
  createdAt: number;
  updatedAt: number;
}

export const userProfileApi = {
  async getUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      const response = await apiCall(`/user-profiles/${userId}`);
      // apiCall returns result.data, which is the profile object directly
      // Handle both formats: direct profile or { profile: ... }
      if (response && typeof response === 'object') {
        if ('profile' in response) {
          return response.profile as UserProfile;
        }
        // Direct profile object
        return response as UserProfile;
      }
      return null;
    } catch (error) {
      // API call failed (404, network error, etc.) - return null instead of throwing
      console.warn('[API] Failed to get user profile:', error);
      return null;
    }
  },

  async updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile> {
    const response = await apiCall(`/user-profiles/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    // Handle both formats
    return ('profile' in response ? response.profile : response) as UserProfile;
  },

  async incrementSessionCount(userId: string): Promise<UserProfile> {
    const response = await apiCall(`/user-profiles/${userId}/increment-session`, {
      method: 'POST',
    });
    return ('profile' in response ? response.profile : response) as UserProfile;
  },

  async addDiscussedTopic(userId: string, topic: string): Promise<UserProfile> {
    const response = await apiCall(`/user-profiles/${userId}/add-topic`, {
      method: 'POST',
      body: JSON.stringify({ topic }),
    });
    return ('profile' in response ? response.profile : response) as UserProfile;
  },

  async updateEmotionalState(userId: string, emotionalState: string): Promise<UserProfile> {
    const response = await apiCall(`/user-profiles/${userId}/emotional-state`, {
      method: 'PUT',
      body: JSON.stringify({ emotionalState }),
    });
    return ('profile' in response ? response.profile : response) as UserProfile;
  },

  async updateCurrentConcerns(userId: string, concerns: string): Promise<UserProfile> {
    const response = await apiCall(`/user-profiles/${userId}/concerns`, {
      method: 'PUT',
      body: JSON.stringify({ concerns }),
    });
    return ('profile' in response ? response.profile : response) as UserProfile;
  },
};

// Export apiCall function for use in other services
export { apiCall };
