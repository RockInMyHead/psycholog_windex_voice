import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const voiceSessions = sqliteTable('voice_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),

  // Voice API данные
  externalSessionId: text('external_session_id'), // ID сессии от Voice API
  agentId: text('agent_id').notNull(), // 'psychologist', 'lawyer', 'consultant', etc.
  wsUrl: text('ws_url'), // WebSocket URL для подключения
  token: text('token'), // Короткоживущий токен авторизации
  expiresAt: integer('expires_at'), // Время истечения токена

  // Статус и метаданные
  status: text('status').notNull().default('active'), // 'active', 'completed', 'failed', 'expired'
  startedAt: integer('started_at'),
  endedAt: integer('ended_at'),
  metadata: text('metadata'), // JSON с дополнительной информацией

  // Summary от Voice Control
  summary: text('summary').notNull().default(''), // Резюме разговора
  endReason: text('end_reason').notNull().default(''), // Причина завершения: 'user_hangup', 'timeout', 'error'

  // Timestamps
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => ({
  // Индекс для поиска сессий пользователя
  userIdIdx: index('voice_sessions_user_id_idx').on(table.userId),

  // Индекс для поиска по external_session_id
  externalSessionIdIdx: index('voice_sessions_external_session_id_idx').on(table.externalSessionId),

  // Индекс для поиска активных сессий
  statusIdx: index('voice_sessions_status_idx').on(table.status),
}));