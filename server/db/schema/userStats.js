"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userStats = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.userStats = (0, sqlite_core_1.sqliteTable)('user_stats', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().unique().references(() => users_1.users.id, { onDelete: 'cascade' }),
    totalChatSessions: (0, sqlite_core_1.integer)('total_chat_sessions').notNull().default(0),
    totalAudioCalls: (0, sqlite_core_1.integer)('total_audio_calls').notNull().default(0),
    totalMeditationMinutes: (0, sqlite_core_1.integer)('total_meditation_minutes').notNull().default(0),
    totalQuotesViewed: (0, sqlite_core_1.integer)('total_quotes_viewed').notNull().default(0),
    lastActivity: (0, sqlite_core_1.integer)('last_activity'),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.integer)('updated_at').notNull(),
});
