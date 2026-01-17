import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const pendingPayments = sqliteTable('pending_payments', {
  id: text('id').primaryKey(),
  yookassaPaymentId: text('yookassa_payment_id').notNull().unique(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  amount: integer('amount').notNull(),
  plan: text('plan').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  status: text('status').notNull().default('pending'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => ({
  // Индекс для поиска платежей пользователя
  userIdIdx: index('pending_payments_user_id_idx').on(table.userId),
}));












