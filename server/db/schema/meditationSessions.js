"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.meditationSessions = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.meditationSessions = (0, sqlite_core_1.sqliteTable)('meditation_sessions', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    meditationTitle: (0, sqlite_core_1.text)('meditation_title').notNull(),
    duration: (0, sqlite_core_1.integer)('duration').notNull(),
    completedAt: (0, sqlite_core_1.integer)('completed_at').notNull(),
    rating: (0, sqlite_core_1.integer)('rating'),
    notes: (0, sqlite_core_1.text)('notes'),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
}, (table) => ({
    // Индекс для поиска медитаций пользователя
    userIdIdx: (0, sqlite_core_1.index)('meditation_sessions_user_id_idx').on(table.userId),
}));
