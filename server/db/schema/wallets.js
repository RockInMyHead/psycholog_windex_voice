"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.wallets = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.wallets = (0, sqlite_core_1.sqliteTable)('wallets', {
    userId: (0, sqlite_core_1.text)('user_id').primaryKey().references(() => users_1.users.id, { onDelete: 'cascade' }),
    balance: (0, sqlite_core_1.integer)('balance').notNull().default(0), // store in kopecks
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.integer)('updated_at').notNull(),
});
