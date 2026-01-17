import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const wallets = sqliteTable('wallets', {
  userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  balance: integer('balance').notNull().default(0), // store in kopecks
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});












