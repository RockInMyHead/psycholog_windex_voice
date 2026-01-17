import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { users } from './users';

export const userProfiles = sqliteTable('user_profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  personalityTraits: text('personality_traits'),
  communicationStyle: text('communication_style'),
  currentConcerns: text('current_concerns'),
  emotionalState: text('emotional_state'),
  stressTriggers: text('stress_triggers'),
  interests: text('interests'),
  dislikes: text('dislikes'),
  values: text('values'),
  workLife: text('work_life'),
  relationships: text('relationships'),
  family: text('family'),
  health: text('health'),
  discussedTopics: text('discussed_topics'),
  recurringThemes: text('recurring_themes'),
  sessionCount: integer('session_count').default(0),
  lastSessionDate: integer('last_session_date'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});












