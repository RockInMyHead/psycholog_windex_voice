import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const conversationHistory = sqliteTable('conversation_history', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sessionId: text('session_id'),
  sessionType: text('session_type').notNull(),
  userMessage: text('user_message').notNull(),
  assistantMessage: text('assistant_message').notNull(),
  timestamp: integer('timestamp').notNull(),
  createdAt: integer('created_at').notNull(),
}, (table) => ({
  // Индексы для поиска истории пользователя
  userIdIdx: index('conversation_history_user_id_idx').on(table.userId),
  timestampIdx: index('conversation_history_timestamp_idx').on(table.timestamp),
}));












