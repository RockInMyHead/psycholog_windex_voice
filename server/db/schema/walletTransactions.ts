import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { wallets } from './wallets';

export const walletTransactions = sqliteTable('wallet_transactions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  type: text('type').notNull(), // credit | debit
  amount: integer('amount').notNull(), // kopecks, positive
  meta: text('meta'),
  idempotencyKey: text('idempotency_key').unique(),
  createdAt: integer('created_at').notNull(),
}, (table) => ({
  // Индексы для производительности
  walletIdIdx: index('wallet_transactions_wallet_id_idx').on(table.userId),
  createdAtIdx: index('wallet_transactions_created_at_idx').on(table.createdAt),
}));












