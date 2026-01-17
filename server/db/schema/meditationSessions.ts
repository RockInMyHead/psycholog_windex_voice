import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const meditationSessions = sqliteTable('meditation_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  meditationTitle: text('meditation_title').notNull(),
  duration: integer('duration').notNull(),
  completedAt: integer('completed_at').notNull(),
  rating: integer('rating'),
  notes: text('notes'),
  createdAt: integer('created_at').notNull(),
}, (table) => ({
  // Индекс для поиска медитаций пользователя
  userIdIdx: index('meditation_sessions_user_id_idx').on(table.userId),
}));












