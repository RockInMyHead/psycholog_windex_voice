import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { chatSessions } from './chatSessions';
import { users } from './users';

export const chatMessages = sqliteTable('chat_messages', {
  id: text('id').primaryKey(),
  sessionId: text('session_id').notNull().references(() => chatSessions.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  role: text('role').notNull(),
  timestamp: integer('timestamp').notNull(),
}, (table) => ({
  // Индексы для быстрого поиска сообщений сессии
  sessionIdIdx: index('chat_messages_session_id_idx').on(table.sessionId),
  timestampIdx: index('chat_messages_timestamp_idx').on(table.timestamp),
}));












