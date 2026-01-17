import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const chatSessions = sqliteTable('chat_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title'),
  startedAt: integer('started_at').notNull(),
  endedAt: integer('ended_at'),
  messageCount: integer('message_count').notNull().default(0),
  createdAt: integer('created_at').notNull(),
}, (table) => ({
  // Индекс для быстрого поиска сессий пользователя
  userIdIdx: index('chat_sessions_user_id_idx').on(table.userId),
}));












