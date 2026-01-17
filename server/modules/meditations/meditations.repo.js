const { db } = require('../../db');
const { schema } = require('../../db');
const { eq, desc, sql } = require('drizzle-orm');

class MeditationsRepository {
  async createMeditationSession(userId, sessionData) {
    const sessionId = `med_${userId}_${Date.now()}`;

    const result = await db.insert(schema.meditationSessions).values({
      id: sessionId,
      userId,
      ...sessionData,
      createdAt: Date.now()
    }).returning();

    return result[0];
  }

  async getUserMeditations(userId, limit = 20, offset = 0) {
    return await db.select()
      .from(schema.meditationSessions)
      .where(eq(schema.meditationSessions.userId, userId))
      .orderBy(desc(schema.meditationSessions.completedAt))
      .limit(limit)
      .offset(offset);
  }

  async getMeditationStats(userId) {
    const [stats] = await db.select({
      totalSessions: sql`COUNT(*)`,
      totalMinutes: sql`SUM(${schema.meditationSessions.duration}) / 60`,
      avgRating: sql`AVG(${schema.meditationSessions.rating})`,
      avgSessionLength: sql`AVG(${schema.meditationSessions.duration})`,
      lastSession: sql`MAX(${schema.meditationSessions.completedAt})`
    })
    .from(schema.meditationSessions)
    .where(eq(schema.meditationSessions.userId, userId));

    return {
      totalSessions: parseInt(stats.totalSessions) || 0,
      totalMinutes: parseFloat(stats.totalMinutes) || 0,
      avgRating: parseFloat(stats.avgRating) || 0,
      avgSessionLength: parseFloat(stats.avgSessionLength) || 0,
      lastSession: stats.lastSession ? new Date(stats.lastSession) : null
    };
  }
}

module.exports = new MeditationsRepository();
