const { db } = require('../../db');
const { schema } = require('../../db');
const { eq } = require('drizzle-orm');
const { sql } = require('drizzle-orm');

class ProfilesRepository {
  async getProfile(userId) {
    const result = await db.select()
      .from(schema.userProfiles)
      .where(eq(schema.userProfiles.userId, userId));

    return result[0] || null;
  }

  async createProfile(userId, profileData = {}) {
    const now = Date.now();
    const profileId = `profile_${Math.random().toString(36).slice(2)}_${now.toString(36)}`;

    const result = await db.insert(schema.userProfiles).values({
      id: profileId,
      userId,
      sessionCount: 0,
      personalityTraits: null,
      communicationStyle: null,
      currentConcerns: null,
      emotionalState: null,
      stressTriggers: null,
      ...profileData,
      createdAt: now,
      updatedAt: now
    }).returning();

    return result[0];
  }

  async upsertProfile(userId, profileData) {
    const existing = await this.getProfile(userId);

    if (existing) {
      // Update existing profile
      const result = await db.update(schema.userProfiles)
        .set({
          ...profileData,
          updatedAt: Date.now()
        })
        .where(eq(schema.userProfiles.userId, userId))
        .returning();

      return result[0];
    } else {
      // Create new profile
      return await this.createProfile(userId, profileData);
    }
  }

  async updateProfile(userId, updates) {
    const result = await db.update(schema.userProfiles)
      .set({
        ...updates,
        updatedAt: Date.now()
      })
      .where(eq(schema.userProfiles.userId, userId))
      .returning();

    return result[0] || null;
  }

  async incrementSessionCount(userId) {
    await db.update(schema.userProfiles)
      .set({
        sessionCount: sql`${schema.userProfiles.sessionCount} + 1`,
        updatedAt: Date.now()
      })
      .where(eq(schema.userProfiles.userId, userId));
  }

  async updateEmotionalState(userId, emotionalState) {
    const result = await db.update(schema.userProfiles)
      .set({
        emotionalState,
        updatedAt: Date.now()
      })
      .where(eq(schema.userProfiles.userId, userId))
      .returning();

    return result[0] || null;
  }

  async getProfilesCount() {
    const result = await db.select({ count: sql`COUNT(*)` })
      .from(schema.userProfiles);

    return result[0].count;
  }
}

module.exports = new ProfilesRepository();
