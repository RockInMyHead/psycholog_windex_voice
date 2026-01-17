"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.walletTransactions = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
exports.walletTransactions = (0, sqlite_core_1.sqliteTable)('wallet_transactions', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull(),
    type: (0, sqlite_core_1.text)('type').notNull(), // credit | debit
    amount: (0, sqlite_core_1.integer)('amount').notNull(), // kopecks, positive
    meta: (0, sqlite_core_1.text)('meta'),
    idempotencyKey: (0, sqlite_core_1.text)('idempotency_key').unique(),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
}, (table) => ({
    // Индексы для производительности
    walletIdIdx: (0, sqlite_core_1.index)('wallet_transactions_wallet_id_idx').on(table.userId),
    createdAtIdx: (0, sqlite_core_1.index)('wallet_transactions_created_at_idx').on(table.createdAt),
}));
