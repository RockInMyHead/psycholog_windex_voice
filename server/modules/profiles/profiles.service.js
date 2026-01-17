const profilesRepo = require('./profiles.repo');
const { ErrorCodes } = require('../../utils/errors');

class ProfilesService {
  constructor() {
    this.repo = profilesRepo;
  }

  async getUserProfile(userId) {
    let profile = await this.repo.getProfile(userId);

    // Auto-create profile if it doesn't exist
    if (!profile) {
      profile = await this.repo.createProfile(userId);
    }

    return this.normalizeProfile(profile);
  }

  async updateUserProfile(userId, updates) {
    // Validate allowed fields to prevent security issues
    const allowedFields = [
      'personalityTraits',
      'communicationStyle',
      'currentConcerns',
      'stressTriggers'
    ];

    const filteredUpdates = {};
    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        // Basic sanitization - trim strings
        filteredUpdates[key] = typeof value === 'string' ? value.trim() : value;
      }
    }

    if (Object.keys(filteredUpdates).length === 0) {
      throw ErrorCodes.VALIDATION_ERROR({ field: 'updates', message: 'No valid fields provided for update' });
    }

    const updatedProfile = await this.repo.upsertProfile(userId, filteredUpdates);

    if (!updatedProfile) {
      throw ErrorCodes.INTERNAL_ERROR();
    }

    return this.normalizeProfile(updatedProfile);
  }

  async incrementSessionCount(userId) {
    // Ensure profile exists
    await this.getUserProfile(userId);

    await this.repo.incrementSessionCount(userId);

    // Return updated profile
    return await this.getUserProfile(userId);
  }

  async updateEmotionalState(userId, emotionalState) {
    // Validate emotional state
    const validStates = ['calm', 'anxious', 'stressed', 'happy', 'neutral', 'excited', 'sad', 'angry'];
    if (!validStates.includes(emotionalState)) {
      throw ErrorCodes.VALIDATION_ERROR({
        field: 'emotionalState',
        message: `Emotional state must be one of: ${validStates.join(', ')}`
      });
    }

    // Ensure profile exists
    await this.getUserProfile(userId);

    const updatedProfile = await this.repo.updateEmotionalState(userId, emotionalState);

    if (!updatedProfile) {
      throw ErrorCodes.INTERNAL_ERROR();
    }

    return this.normalizeProfile(updatedProfile);
  }

  // Normalize profile data for API response
  normalizeProfile(profile) {
    if (!profile) return null;

    return {
      id: profile.id,
      userId: profile.userId,
      personalityTraits: profile.personalityTraits,
      communicationStyle: profile.communicationStyle,
      currentConcerns: profile.currentConcerns,
      emotionalState: profile.emotionalState,
      stressTriggers: profile.stressTriggers,
      sessionCount: profile.sessionCount,
      createdAt: new Date(profile.createdAt),
      updatedAt: new Date(profile.updatedAt)
    };
  }
}

module.exports = new ProfilesService();
