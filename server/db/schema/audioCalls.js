"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.audioCalls = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.audioCalls = (0, sqlite_core_1.sqliteTable)('audio_calls', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    startedAt: (0, sqlite_core_1.integer)('started_at').notNull(),
    endedAt: (0, sqlite_core_1.integer)('ended_at'),
    duration: (0, sqlite_core_1.integer)('duration').notNull(),
    status: (0, sqlite_core_1.text)('status').notNull().default('completed'),
    notes: (0, sqlite_core_1.text)('notes'),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
}, (table) => ({
    // Индекс для поиска звонков пользователя
    userIdIdx: (0, sqlite_core_1.index)('audio_calls_user_id_idx').on(table.userId),
}));
