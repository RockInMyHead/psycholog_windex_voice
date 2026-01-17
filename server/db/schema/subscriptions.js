"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.subscriptions = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.subscriptions = (0, sqlite_core_1.sqliteTable)('subscriptions', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    plan: (0, sqlite_core_1.text)('plan').notNull(),
    status: (0, sqlite_core_1.text)('status').notNull().default('active'),
    yookassaPaymentId: (0, sqlite_core_1.text)('yookassa_payment_id'),
    startedAt: (0, sqlite_core_1.integer)('started_at').notNull(),
    expiresAt: (0, sqlite_core_1.integer)('expires_at'),
    autoRenew: (0, sqlite_core_1.integer)('auto_renew').notNull().default(1),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.integer)('updated_at').notNull(),
    audioSessionsLimit: (0, sqlite_core_1.integer)('audio_sessions_limit'),
    audioSessionsUsed: (0, sqlite_core_1.integer)('audio_sessions_used').default(0),
    lastAudioResetAt: (0, sqlite_core_1.integer)('last_audio_reset_at'),
    meditationAccess: (0, sqlite_core_1.integer)('meditation_access').default(0),
    freeSessionsRemaining: (0, sqlite_core_1.integer)('free_sessions_remaining').default(0),
}, (table) => ({
    // Индекс для поиска подписок пользователя
    userIdIdx: (0, sqlite_core_1.index)('subscriptions_user_id_idx').on(table.userId),
}));
