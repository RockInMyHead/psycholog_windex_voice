import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const subscriptions = sqliteTable('subscriptions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  plan: text('plan').notNull(),
  status: text('status').notNull().default('active'),
  yookassaPaymentId: text('yookassa_payment_id'),
  startedAt: integer('started_at').notNull(),
  expiresAt: integer('expires_at'),
  autoRenew: integer('auto_renew').notNull().default(1),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  audioSessionsLimit: integer('audio_sessions_limit'),
  audioSessionsUsed: integer('audio_sessions_used').default(0),
  lastAudioResetAt: integer('last_audio_reset_at'),
  meditationAccess: integer('meditation_access').default(0),
  freeSessionsRemaining: integer('free_sessions_remaining').default(0),
}, (table) => ({
  // Индекс для поиска подписок пользователя
  userIdIdx: index('subscriptions_user_id_idx').on(table.userId),
}));












