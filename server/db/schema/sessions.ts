import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(),
  lastAccessedAt: integer('last_accessed_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
}, (table) => ({
  // Индекс для поиска сессий пользователя
  userIdIdx: index('sessions_user_id_idx').on(table.userId),
}));












