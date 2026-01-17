"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processedWebhookEvents = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
exports.processedWebhookEvents = (0, sqlite_core_1.sqliteTable)('processed_webhook_events', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    eventId: (0, sqlite_core_1.text)('event_id').notNull().unique(),
    processedAt: (0, sqlite_core_1.integer)('processed_at').notNull(),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
});
