"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sessions = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.sessions = (0, sqlite_core_1.sqliteTable)('sessions', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    expiresAt: (0, sqlite_core_1.integer)('expires_at').notNull(),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
    lastAccessedAt: (0, sqlite_core_1.integer)('last_accessed_at').notNull(),
    ipAddress: (0, sqlite_core_1.text)('ip_address'),
    userAgent: (0, sqlite_core_1.text)('user_agent'),
}, (table) => ({
    // Индекс для поиска сессий пользователя
    userIdIdx: (0, sqlite_core_1.index)('sessions_user_id_idx').on(table.userId),
}));
