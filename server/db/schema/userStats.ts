import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const userStats = sqliteTable('user_stats', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  totalChatSessions: integer('total_chat_sessions').notNull().default(0),
  totalAudioCalls: integer('total_audio_calls').notNull().default(0),
  totalMeditationMinutes: integer('total_meditation_minutes').notNull().default(0),
  totalQuotesViewed: integer('total_quotes_viewed').notNull().default(0),
  lastActivity: integer('last_activity'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});












