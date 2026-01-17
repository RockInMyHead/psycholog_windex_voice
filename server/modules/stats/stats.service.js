const statsRepo = require('./stats.repo');

class StatsService {
  constructor() {
    this.repo = statsRepo;
  }

  async getUserStats(userId) {
    const rawStats = await this.repo.getUserStats(userId);

    // Calculate derived metrics
    const streak = this.calculateActivityStreak(rawStats);
    const level = this.calculateUserLevel(rawStats);

    return {
      // Chat statistics
      chat: {
        totalSessions: rawStats.chat.totalSessions,
        totalMessages: rawStats.chat.totalMessages,
        lastActivity: rawStats.chat.lastActivity ? new Date(rawStats.chat.lastActivity).toISOString() : null
      },

      // Audio statistics
      audio: {
        totalCalls: rawStats.audio.totalCalls,
        totalMinutes: rawStats.audio.totalMinutes,
        lastCall: rawStats.audio.lastCall ? new Date(rawStats.audio.lastCall).toISOString() : null
      },

      // Meditation statistics
      meditation: {
        totalSessions: rawStats.meditation.totalSessions,
        totalMinutes: Math.round(rawStats.meditation.totalMinutes * 10) / 10, // Round to 1 decimal
        avgRating: Math.round(rawStats.meditation.avgRating * 10) / 10,
        lastSession: rawStats.meditation.lastSession ? new Date(rawStats.meditation.lastSession).toISOString() : null
      },

      // Quotes statistics
      quotes: {
        totalViewed: rawStats.quotes.totalViewed,
        totalLiked: rawStats.quotes.totalLiked
      },

      // Wallet statistics
      wallet: {
        balance: rawStats.wallet.balance / 100, // Convert kopecks to rubles
        totalEarned: rawStats.wallet.totalEarned / 100,
        totalSpent: rawStats.wallet.totalSpent / 100
      },

      // Derived metrics
      streak: streak,
      level: level,
      engagement: this.calculateEngagementScore(rawStats)
    };
  }

  calculateActivityStreak(stats) {
    // Simple streak calculation based on recent activity
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    // Check if user was active in the last 7 days
    const recentActivities = [
      stats.chat.lastActivity,
      stats.audio.lastCall,
      stats.meditation.lastSession
    ].filter(Boolean);

    if (recentActivities.length === 0) return 0;

    const mostRecent = Math.max(...recentActivities);
    const daysSinceActivity = Math.floor((now - mostRecent) / dayMs);

    return daysSinceActivity <= 7 ? Math.max(1, 8 - daysSinceActivity) : 0;
  }

  calculateUserLevel(stats) {
    // Simple leveling system based on activity
    const totalActivities = stats.chat.totalSessions +
                          stats.audio.totalCalls +
                          stats.meditation.totalSessions;

    if (totalActivities >= 100) return 'expert';
    if (totalActivities >= 50) return 'advanced';
    if (totalActivities >= 20) return 'intermediate';
    if (totalActivities >= 5) return 'beginner';
    return 'newcomer';
  }

  calculateEngagementScore(stats) {
    // Engagement score from 0-100 based on activity diversity and frequency
    const scores = {
      chat: Math.min(stats.chat.totalSessions * 5, 25),
      audio: Math.min(stats.audio.totalCalls * 10, 25),
      meditation: Math.min(stats.meditation.totalSessions * 8, 25),
      quotes: Math.min(stats.quotes.totalLiked * 5, 25)
    };

    const totalScore = Object.values(scores).reduce((sum, score) => sum + score, 0);

    return Math.min(100, totalScore);
  }
}

module.exports = new StatsService();
