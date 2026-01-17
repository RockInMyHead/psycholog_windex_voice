import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const processedWebhookEvents = sqliteTable('processed_webhook_events', {
  id: text('id').primaryKey(),
  eventId: text('event_id').notNull().unique(),
  processedAt: integer('processed_at').notNull(),
  createdAt: integer('created_at').notNull(),
});












