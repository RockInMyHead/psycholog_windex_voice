import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const audioCalls = sqliteTable('audio_calls', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  startedAt: integer('started_at').notNull(),
  endedAt: integer('ended_at'),
  duration: integer('duration').notNull(),
  status: text('status').notNull().default('completed'),
  notes: text('notes'),
  createdAt: integer('created_at').notNull(),
}, (table) => ({
  // Индекс для поиска звонков пользователя
  userIdIdx: index('audio_calls_user_id_idx').on(table.userId),
}));












