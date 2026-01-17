"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pendingPayments = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.pendingPayments = (0, sqlite_core_1.sqliteTable)('pending_payments', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    yookassaPaymentId: (0, sqlite_core_1.text)('yookassa_payment_id').notNull().unique(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    amount: (0, sqlite_core_1.integer)('amount').notNull(),
    plan: (0, sqlite_core_1.text)('plan').notNull(),
    idempotencyKey: (0, sqlite_core_1.text)('idempotency_key').notNull().unique(),
    status: (0, sqlite_core_1.text)('status').notNull().default('pending'),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.integer)('updated_at').notNull(),
}, (table) => ({
    // Индекс для поиска платежей пользователя
    userIdIdx: (0, sqlite_core_1.index)('pending_payments_user_id_idx').on(table.userId),
}));
