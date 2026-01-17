const dbModule = require('../../db');
const { eq, desc, and, gte, sql } = require('drizzle-orm');

class AccessRepository {
  async getSubscription(userId) {
    const { db, schema } = dbModule;
    if (!db) throw new Error('Database connection not initialized');
    
    const result = await db.select()
      .from(schema.subscriptions)
      .where(eq(schema.subscriptions.userId, userId))
      .orderBy(desc(schema.subscriptions.createdAt))
      .limit(1);

    return result[0] || null;
  }

  async getAudioUsage(userId) {
    const { db, schema } = dbModule;
    if (!db) throw new Error('Database connection not initialized');

    // Get audio calls from current month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [usage] = await db.select({
      totalCalls: sql`COUNT(*)`,
      totalMinutes: sql`SUM(${schema.audioCalls.duration})`
    })
    .from(schema.audioCalls)
    .where(and(
      eq(schema.audioCalls.userId, userId),
      eq(schema.audioCalls.status, 'completed'),
      gte(schema.audioCalls.startedAt, startOfMonth.getTime())
    ));

    return {
      totalCalls: parseInt(usage?.totalCalls || 0),
      totalMinutes: parseInt(usage?.totalMinutes || 0)
    };
  }
}

module.exports = new AccessRepository();
