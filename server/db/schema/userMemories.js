"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userMemories = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.userMemories = (0, sqlite_core_1.sqliteTable)('user_memories', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    type: (0, sqlite_core_1.text)('type').notNull(), // 'chat', 'voice', etc.
    content: (0, sqlite_core_1.text)('content').notNull(),
    updatedAt: (0, sqlite_core_1.integer)('updated_at').notNull(),
}, (table) => ({
    // UNIQUE constraint на userId + type
    userIdTypeUnique: (0, sqlite_core_1.uniqueIndex)('user_memories_user_id_type_unique').on(table.userId, table.type),
    // Индексы для производительности
    userIdIdx: (0, sqlite_core_1.index)('user_memories_user_id_idx').on(table.userId),
    typeIdx: (0, sqlite_core_1.index)('user_memories_type_idx').on(table.type),
}));
