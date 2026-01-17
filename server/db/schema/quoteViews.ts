import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { users } from './users';
import { quotes } from './quotes';

export const quoteViews = sqliteTable('quote_views', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  quoteId: text('quote_id').notNull().references(() => quotes.id, { onDelete: 'cascade' }),
  viewedAt: integer('viewed_at').notNull(),
  liked: integer('liked').notNull().default(0),
}, (table) => ({
  // Индексы для поиска просмотров пользователя
  userIdIdx: index('quote_views_user_id_idx').on(table.userId),
  quoteIdIdx: index('quote_views_quote_id_idx').on(table.quoteId),
}));












