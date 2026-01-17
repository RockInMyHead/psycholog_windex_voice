"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatSessions = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.chatSessions = (0, sqlite_core_1.sqliteTable)('chat_sessions', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    title: (0, sqlite_core_1.text)('title'),
    startedAt: (0, sqlite_core_1.integer)('started_at').notNull(),
    endedAt: (0, sqlite_core_1.integer)('ended_at'),
    messageCount: (0, sqlite_core_1.integer)('message_count').notNull().default(0),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
}, (table) => ({
    // Индекс для быстрого поиска сессий пользователя
    userIdIdx: (0, sqlite_core_1.index)('chat_sessions_user_id_idx').on(table.userId),
}));
