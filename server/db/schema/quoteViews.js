"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.quoteViews = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
const quotes_1 = require("./quotes");
exports.quoteViews = (0, sqlite_core_1.sqliteTable)('quote_views', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().references(() => users_1.users.id, { onDelete: 'cascade' }),
    quoteId: (0, sqlite_core_1.text)('quote_id').notNull().references(() => quotes_1.quotes.id, { onDelete: 'cascade' }),
    viewedAt: (0, sqlite_core_1.integer)('viewed_at').notNull(),
    liked: (0, sqlite_core_1.integer)('liked').notNull().default(0),
}, (table) => ({
    // Индексы для поиска просмотров пользователя
    userIdIdx: (0, sqlite_core_1.index)('quote_views_user_id_idx').on(table.userId),
    quoteIdIdx: (0, sqlite_core_1.index)('quote_views_quote_id_idx').on(table.quoteId),
}));
