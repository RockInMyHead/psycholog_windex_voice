import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const payments = sqliteTable('payments', {
  id: text('id').primaryKey(),
  provider: text('provider').notNull().default('yookassa'),
  providerPaymentId: text('provider_payment_id').notNull().unique(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  amount: integer('amount').notNull(), // в копейках
  currency: text('currency').notNull().default('RUB'),
  plan: text('plan'),
  status: text('status').notNull().default('pending'), // pending, succeeded, canceled, failed
  clientIdempotencyKey: text('client_idempotency_key').unique(), // защита от двойных кликов
  creditedAt: integer('credited_at'), // timestamp зачисления
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => ({
  // Индексы для производительности
  userIdIdx: index('payments_user_id_idx').on(table.userId),
  providerPaymentIdIdx: index('payments_provider_payment_id_idx').on(table.providerPaymentId),
  statusIdx: index('payments_status_idx').on(table.status),
  clientIdempotencyKeyIdx: index('payments_client_idempotency_key_idx').on(table.clientIdempotencyKey),
}));
