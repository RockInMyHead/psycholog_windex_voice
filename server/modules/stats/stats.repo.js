const { db } = require('../../db');
const { schema } = require('../../db');
const { eq, sql, desc } = require('drizzle-orm');

class StatsRepository {
  async getUserStats(userId) {
    // Chat sessions stats
    const [chatStats] = await db.select({
      totalSessions: sql`COUNT(*)`,
      totalMessages: sql`SUM(${schema.chatSessions.messageCount})`,
      lastActivity: sql`MAX(${schema.chatSessions.startedAt})`
    })
    .from(schema.chatSessions)
    .where(eq(schema.chatSessions.userId, userId));

    // Audio calls stats
    const [audioStats] = await db.select({
      totalCalls: sql`COUNT(*)`,
      totalMinutes: sql`SUM(${schema.audioCalls.duration})`,
      lastCall: sql`MAX(${schema.audioCalls.startedAt})`
    })
    .from(schema.audioCalls)
    .where(eq(schema.audioCalls.userId, userId));

    // Meditation stats
    const [meditationStats] = await db.select({
      totalSessions: sql`COUNT(*)`,
      totalMinutes: sql`SUM(${schema.meditationSessions.duration}) / 60`,
      avgRating: sql`AVG(${schema.meditationSessions.rating})`,
      lastSession: sql`MAX(${schema.meditationSessions.completedAt})`
    })
    .from(schema.meditationSessions)
    .where(eq(schema.meditationSessions.userId, userId));

    // Quotes stats
    const [quoteStats] = await db.select({
      totalViewed: sql`COUNT(DISTINCT ${schema.quoteViews.quoteId})`,
      totalLiked: sql`COUNT(CASE WHEN ${schema.quoteViews.liked} = 1 THEN 1 END)`
    })
    .from(schema.quoteViews)
    .where(eq(schema.quoteViews.userId, userId));

    // Wallet stats
    const [walletStats] = await db.select({
      balance: schema.wallets.balance,
      totalEarned: sql`SUM(CASE WHEN ${schema.walletTransactions.type} = 'topup' THEN ${schema.walletTransactions.amount} ELSE 0 END)`,
      totalSpent: sql`SUM(CASE WHEN ${schema.walletTransactions.type} = 'debit' THEN ${schema.walletTransactions.amount} ELSE 0 END)`
    })
    .from(schema.wallets)
    .leftJoin(schema.walletTransactions, eq(schema.wallets.userId, schema.walletTransactions.userId))
    .where(eq(schema.wallets.userId, userId))
    .groupBy(schema.wallets.userId);

    return {
      chat: {
        totalSessions: parseInt(chatStats.totalSessions) || 0,
        totalMessages: parseInt(chatStats.totalMessages) || 0,
        lastActivity: chatStats.lastActivity || null
      },
      audio: {
        totalCalls: parseInt(audioStats.totalCalls) || 0,
        totalMinutes: parseInt(audioStats.totalMinutes) || 0,
        lastCall: audioStats.lastCall || null
      },
      meditation: {
        totalSessions: parseInt(meditationStats.totalSessions) || 0,
        totalMinutes: parseFloat(meditationStats.totalMinutes) || 0,
        avgRating: parseFloat(meditationStats.avgRating) || 0,
        lastSession: meditationStats.lastSession || null
      },
      quotes: {
        totalViewed: parseInt(quoteStats.totalViewed) || 0,
        totalLiked: parseInt(quoteStats.totalLiked) || 0
      },
      wallet: walletStats[0] || {
        balance: 0,
        totalEarned: 0,
        totalSpent: 0
      }
    };
  }

  async getGlobalStats() {
    // System-wide statistics
    const [userStats] = await db.select({
      totalUsers: sql`COUNT(*)`,
      activeUsers: sql`COUNT(CASE WHEN ${schema.users.updatedAt} > ${Date.now() - 30 * 24 * 60 * 60 * 1000} THEN 1 END)`
    })
    .from(schema.users);

    return {
      totalUsers: parseInt(userStats.totalUsers) || 0,
      activeUsers: parseInt(userStats.activeUsers) || 0
    };
  }
}

module.exports = new StatsRepository();
