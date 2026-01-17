"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userProfiles = void 0;
const sqlite_core_1 = require("drizzle-orm/sqlite-core");
const users_1 = require("./users");
exports.userProfiles = (0, sqlite_core_1.sqliteTable)('user_profiles', {
    id: (0, sqlite_core_1.text)('id').primaryKey(),
    userId: (0, sqlite_core_1.text)('user_id').notNull().unique().references(() => users_1.users.id, { onDelete: 'cascade' }),
    personalityTraits: (0, sqlite_core_1.text)('personality_traits'),
    communicationStyle: (0, sqlite_core_1.text)('communication_style'),
    currentConcerns: (0, sqlite_core_1.text)('current_concerns'),
    emotionalState: (0, sqlite_core_1.text)('emotional_state'),
    stressTriggers: (0, sqlite_core_1.text)('stress_triggers'),
    interests: (0, sqlite_core_1.text)('interests'),
    dislikes: (0, sqlite_core_1.text)('dislikes'),
    values: (0, sqlite_core_1.text)('values'),
    workLife: (0, sqlite_core_1.text)('work_life'),
    relationships: (0, sqlite_core_1.text)('relationships'),
    family: (0, sqlite_core_1.text)('family'),
    health: (0, sqlite_core_1.text)('health'),
    discussedTopics: (0, sqlite_core_1.text)('discussed_topics'),
    recurringThemes: (0, sqlite_core_1.text)('recurring_themes'),
    sessionCount: (0, sqlite_core_1.integer)('session_count').default(0),
    lastSessionDate: (0, sqlite_core_1.integer)('last_session_date'),
    createdAt: (0, sqlite_core_1.integer)('created_at').notNull(),
    updatedAt: (0, sqlite_core_1.integer)('updated_at').notNull(),
});
