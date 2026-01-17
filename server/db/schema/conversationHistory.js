"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.conversationHistory = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.conversationHistory = (0, sqlite_core_1.sqliteTable)('conversation_history', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    sessionId: (0, sqlite_core_1.text)('session_id'),
    sessionType: (0, sqlite_core_1.text)('session_type').notNull(),
    userMessage: (0, sqlite_core_1.text)('user_message').notNull(),
    assistantMessage: (0, sqlite_core_1.text)('assistant_message').notNull(),
    timestamp: (0, sqlite_core_1.integer)('timestamp').notNull(),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
}, (table) => ({
    // Индексы для поиска истории пользователя
    userIdIdx: (0, sqlite_core_1.index)('conversation_history_user_id_idx').on(table.userId),
    timestampIdx: (0, sqlite_core_1.index)('conversation_history_timestamp_idx').on(table.timestamp),
}));
