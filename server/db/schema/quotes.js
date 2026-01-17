"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.quotes = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
exports.quotes = (0, sqlite_core_1.sqliteTable)('quotes', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    text: (0, sqlite_core_1.text)('text').notNull(),
    author: (0, sqlite_core_1.text)('author').notNull(),
    category: (0, sqlite_core_1.text)('category').notNull(),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
});
