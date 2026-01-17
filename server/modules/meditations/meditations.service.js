const meditationsRepo = require('./meditations.repo');

class MeditationsService {
  constructor() {
    this.repo = meditationsRepo;
  }

  async createMeditationSession(userId, sessionData) {
    const completedAt = Date.now();

    const session = await this.repo.createMeditationSession(userId, {
      ...sessionData,
      completedAt
    });

    return this.normalizeSession(session);
  }

  async getUserMeditations(userId, limit = 20, offset = 0) {
    const sessions = await this.repo.getUserMeditations(userId, limit, offset);
    return sessions.map(session => this.normalizeSession(session));
  }

  async getMeditationStats(userId) {
    return await this.repo.getMeditationStats(userId);
  }

  // Normalize session for API response
  normalizeSession(session) {
    if (!session) return null;

    return {
      id: session.id,
      userId: session.userId,
      meditationTitle: session.meditationTitle,
      duration: session.duration,
      completedAt: new Date(session.completedAt),
      rating: session.rating,
      notes: session.notes,
      createdAt: new Date(session.createdAt)
    };
  }
}

module.exports = new MeditationsService();
