"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatMessages = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const chatSessions_1 = require("./chatSessions");
const users_1 = require("./users");
exports.chatMessages = (0, sqlite_core_1.sqliteTable)('chat_messages', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    sessionId: (0, sqlite_core_1.text)('session_id').notNull().references(() => chatSessions_1.chatSessions.id, { onDelete: 'cascade' }),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    content: (0, sqlite_core_1.text)('content').notNull(),
    role: (0, sqlite_core_1.text)('role').notNull(),
    timestamp: (0, sqlite_core_1.integer)('timestamp').notNull(),
}, (table) => ({
    // Индексы для быстрого поиска сообщений сессии
    sessionIdIdx: (0, sqlite_core_1.index)('chat_messages_session_id_idx').on(table.sessionId),
    timestampIdx: (0, sqlite_core_1.index)('chat_messages_timestamp_idx').on(table.timestamp),
}));
