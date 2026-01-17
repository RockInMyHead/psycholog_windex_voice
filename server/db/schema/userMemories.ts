import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const userMemories = sqliteTable('user_memories', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').notNull(), // 'chat', 'voice', etc.
  content: text('content').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, (table) => ({
  // UNIQUE constraint на userId + type
  userIdTypeUnique: uniqueIndex('user_memories_user_id_type_unique').on(table.userId, table.type),
  // Индексы для производительности
  userIdIdx: index('user_memories_user_id_idx').on(table.userId),
  typeIdx: index('user_memories_type_idx').on(table.type),
}));
