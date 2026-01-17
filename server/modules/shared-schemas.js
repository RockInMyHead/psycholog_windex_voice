const { sqliteTable, text, integer } = require('drizzle-orm/sqlite-core');

// Wallet tables
const wallets = sqliteTable('wallets', {
  userId: text('user_id').primaryKey(),
  balance: integer('balance').notNull().default(0), // store in kopecks
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

const walletTransactions = sqliteTable('wallet_transactions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  type: text('type').notNull(), // credit | debit
  amount: integer('amount').notNull(), // kopecks, positive
  meta: text('meta'),
  idempotencyKey: text('idempotency_key').unique(),
  createdAt: integer('created_at').notNull(),
});

// Pending payments table
const pendingPayments = sqliteTable('pending_payments', {
  id: text('id').primaryKey(),
  yookassaPaymentId: text('yookassa_payment_id').notNull().unique(),
  userId: text('user_id').notNull(),
  amount: integer('amount').notNull(),
  plan: text('plan').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  status: text('status').notNull().default('pending'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

// Processed webhook events table
const processedWebhookEvents = sqliteTable('processed_webhook_events', {
  id: text('id').primaryKey(),
  eventId: text('event_id').notNull().unique(),
  processedAt: integer('processed_at').notNull(),
  createdAt: integer('created_at').notNull(),
});

module.exports = {
  wallets,
  walletTransactions,
  pendingPayments,
  processedWebhookEvents
};
