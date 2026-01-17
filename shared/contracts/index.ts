// =============================================================================
// SHARED CONTRACTS - Общие типы и DTO для Windexs-Психолог
// =============================================================================
// Этот файл содержит единую "правду" по типам данных.
// Используется и frontend (src/), и backend (server/).
//
// ПРАВИЛА:
// - Никаких зависимостей от React, Express, или других фреймворков
// - Только чистые TypeScript типы и интерфейсы
// - Entity = как хранится в БД
// - DTO = что передается по API (может быть шире/уже Entity)
// =============================================================================

// =============================================================================
// BASE ENTITIES (как хранятся в БД)
// =============================================================================

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  passwordHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Wallet {
  id: string;
  userId: string;
  balance: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WalletTransaction {
  id: string;
  walletId: string;
  type: 'credit' | 'debit';
  amount: number;
  reason: 'voice_call' | 'chat' | 'topup' | 'refund';
  description: string;
  idempotencyKey: string;
  createdAt: Date;
}

export interface ChatSession {
  id: string;
  userId: string;
  title?: string;
  startedAt: Date;
  endedAt?: Date;
  messageCount: number;
  createdAt: Date;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  userId: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
}

export interface AudioCall {
  id: string;
  userId: string;
  startedAt: Date;
  endedAt?: Date;
  duration: number; // seconds
  status: 'active' | 'completed' | 'missed' | 'cancelled';
  notes?: string;
  createdAt: Date;
}

export interface MeditationSession {
  id: string;
  userId: string;
  meditationTitle: string;
  duration: number; // minutes
  completedAt: Date;
  rating?: 1 | 2 | 3 | 4 | 5;
  notes?: string;
  createdAt: Date;
}

export interface Quote {
  id: string;
  text: string;
  author: string;
  category: string;
  createdAt: Date;
}

export interface QuoteView {
  id: string;
  userId: string;
  quoteId: string;
  viewedAt: Date;
  liked: 0 | 1;
}

export interface UserStats {
  id: string;
  userId: string;
  totalChatSessions: number;
  totalAudioCalls: number;
  totalMeditationMinutes: number;
  totalQuotesViewed: number;
  lastActivity?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Subscription {
  id: string;
  userId: string;
  plan: 'free_trial' | 'paid';
  status: 'active' | 'inactive' | 'cancelled' | 'used';
  yookassaPaymentId?: string;
  startedAt: Date;
  expiresAt?: Date;
  autoRenew: 0 | 1;
  audioSessionsLimit?: number;
  audioSessionsUsed: number;
  meditationAccess: 0 | 1;
  freeSessionsRemaining: number;
  createdAt: Date;
  updatedAt: Date;
}

// =============================================================================
// API DTOs (что передается по HTTP)
// =============================================================================

// Authentication DTOs
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

export interface AuthResponse {
  user: User;
  sessionId: string;
}

export interface SessionResponse {
  user: User;
  isAuthenticated: boolean;
}

// Chat DTOs
export interface CreateChatSessionRequest {
  userId: string;
  title?: string;
}

export interface SendMessageRequest {
  sessionId: string;
  userId: string;
  content: string;
  role: 'user';
}

export interface ChatMessageResponse {
  id: string;
  sessionId: string;
  content: string;
  role: 'assistant';
  createdAt: Date;
  cost: number; // cost in rubles
}

// Wallet DTOs
export interface WalletInfo {
  balance: number;
  balanceKopecks: number;
  transactions: WalletTransaction[];
}

export interface TopupRequest {
  userId: string;
  amount: number;
  meta?: Record<string, unknown>;
}

export interface DebitRequest {
  userId: string;
  amount: number;
  reason: string;
  idempotencyKey: string;
}

export interface DebitResponse {
  newBalance: number;
  transaction: WalletTransaction;
}

// Audio DTOs
export interface CreateAudioCallRequest {
  userId: string;
}

export interface AudioCallResponse {
  id: string;
  userId: string;
  startedAt: Date;
  status: 'active';
}

export interface EndAudioCallRequest {
  duration: number;
}

export interface EndAudioCallResponse {
  id: string;
  duration: number;
  endedAt: Date;
  cost: number;
  status: 'completed';
}

export interface TranscriptionResponse {
  text: string;
  language: string;
  duration?: number;
}

export interface SpeechRequest {
  text: string;
  voice?: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
  speed?: number;
}

// Payment DTOs
export interface CreatePaymentRequest {
  amount: number;
  currency?: 'RUB';
  description: string;
  userId: string;
  plan: string;
}

export interface PaymentResponse {
  paymentId: string;
  paymentUrl: string;
  status: string;
  amount: number;
}

// Meditation DTOs
export interface CompleteMeditationRequest {
  userId: string;
  meditationTitle: string;
  duration: number;
  rating?: 1 | 2 | 3 | 4 | 5;
  notes?: string;
}

// Quote DTOs
export interface QuoteResponse {
  id: string;
  text: string;
  author: string;
  category: string;
  likesCount: number;
}

export interface ToggleLikeRequest {
  quoteId: string;
}

// User Profile DTOs
export interface UserProfile {
  userId: string;
  personalityTraits?: string;
  communicationStyle?: string;
  currentConcerns?: string;
  emotionalState?: string;
  totalSessions: number;
  lastActivity?: Date;
}

export interface UpdateProfileRequest {
  personalityTraits?: string;
  communicationStyle?: string;
  currentConcerns?: string;
}

export interface UpdateEmotionalStateRequest {
  emotionalState: string;
}

// Memory DTOs
export interface MemoryEntry {
  type: 'voice' | 'chat' | 'general';
  content: string;
  importance: 'low' | 'medium' | 'high';
  createdAt: Date;
}

export interface AppendMemoryRequest {
  content: string;
  importance?: 'low' | 'medium' | 'high';
}

// Stats DTOs
export interface UserStatsResponse {
  totalChatSessions: number;
  totalAudioCalls: number;
  totalMeditationMinutes: number;
  totalQuotesViewed: number;
  lastActivity?: Date;
  totalSpent: number; // in rubles
}

// Access Control DTOs
export interface AudioAccessResponse {
  hasAccess: boolean;
  type: 'free_trial' | 'paid' | 'subscription';
  remaining?: number;
  total?: number;
}

export interface MeditationAccessResponse {
  hasAccess: boolean;
  type: 'paid' | 'subscription';
}

export interface UseAudioSessionResponse {
  success: boolean;
  remainingSessions?: number;
}

// Subscription DTOs
export interface SubscriptionInfo {
  plan: string;
  status: string;
  remainingAudioSessions?: number;
  meditationAccess: boolean;
  freeSessionsRemaining: number;
}

export interface CreateFreeTrialResponse {
  success: boolean;
  message: string;
}

// =============================================================================
// UTILITY TYPES
// =============================================================================

export type ApiResponse<T> = {
  success: true;
  data: T;
} | {
  success: false;
  error: string;
  code?: string;
};

export type PaginatedResponse<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
};

// =============================================================================
// VALIDATION SCHEMAS (runtime validation)
// =============================================================================

// Примеры Joi схем для валидации (используются на backend)
export const loginRequestSchema = {
  email: 'string',
  password: 'string'
};

export const sendMessageSchema = {
  sessionId: 'string',
  userId: 'string',
  content: 'string',
  role: 'user'
};

export const debitWalletSchema = {
  userId: 'string',
  amount: 'number',
  reason: 'string',
  idempotencyKey: 'string'
};

// =============================================================================
// CONSTANTS (общие для frontend и backend)
// =============================================================================

export const AUDIO_COST_PER_MINUTE = 8; // rubles
export const CHAT_COST_PER_TOKEN = 0.2; // rubles per 1000 tokens

export const MAX_AUDIO_DURATION = 30 * 60; // 30 minutes
export const MAX_MESSAGE_LENGTH = 2000; // characters
export const MAX_SESSION_MESSAGES = 100; // messages per session

export const SUPPORTED_VOICES = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'] as const;
export const SUPPORTED_LANGUAGES = ['ru', 'en'] as const;

export const RATE_LIMITS = {
  messages: { window: 60, max: 10 }, // 10 messages per minute
  audio: { window: 60, max: 5 },     // 5 audio calls per minute
  payments: { window: 300, max: 3 }  // 3 payments per 5 minutes
} as const;