"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.payments = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.payments = (0, sqlite_core_1.sqliteTable)('payments', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    provider: (0, sqlite_core_1.text)('provider').notNull().default('yookassa'),
    providerPaymentId: (0, sqlite_core_1.text)('provider_payment_id').notNull().unique(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    amount: (0, sqlite_core_1.integer)('amount').notNull(), // в копейках
    currency: (0, sqlite_core_1.text)('currency').notNull().default('RUB'),
    plan: (0, sqlite_core_1.text)('plan'),
    status: (0, sqlite_core_1.text)('status').notNull().default('pending'), // pending, succeeded, canceled, failed
    clientIdempotencyKey: (0, sqlite_core_1.text)('client_idempotency_key').unique(), // защита от двойных кликов
    creditedAt: (0, sqlite_core_1.integer)('credited_at'), // timestamp зачисления
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.integer)('updated_at').notNull(),
}, (table) => ({
    // Индексы для производительности
    userIdIdx: (0, sqlite_core_1.index)('payments_user_id_idx').on(table.userId),
    providerPaymentIdIdx: (0, sqlite_core_1.index)('payments_provider_payment_id_idx').on(table.providerPaymentId),
    statusIdx: (0, sqlite_core_1.index)('payments_status_idx').on(table.status),
    clientIdempotencyKeyIdx: (0, sqlite_core_1.index)('payments_client_idempotency_key_idx').on(table.clientIdempotencyKey),
}));
