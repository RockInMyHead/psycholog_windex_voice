const accessRepo = require('./access.repo');
const { subscriptionService } = require('../../database');
const walletService = require('../wallet/wallet.service');

class AccessService {
  constructor() {
    this.repo = accessRepo;
  }

  async checkAudioAccess(userId) {
    let subscription = await this.repo.getSubscription(userId);

    // If no subscription, try to create free trial if user has wallet balance
    if (!subscription || subscription.status !== 'active') {
      // Check if user has wallet balance (at least 8 rubles = 800 kopecks)
      try {
        const walletData = await walletService.getWallet(userId);
        // Handle both direct wallet object and wrapped response
        const wallet = walletData?.data || walletData;
        const balance = wallet?.balance || 0;
        
        console.log(`[Access] User ${userId} - subscription: ${subscription ? subscription.id : 'none'}, balance: ${balance} kopecks`);
        
        // If user has money but no subscription, create free trial
        if (balance >= 800 && !subscription) {
          console.log(`[Access] User ${userId} has balance ${balance} kopecks but no subscription, creating free trial...`);
          try {
            const { subscriptionService } = require('../../database');
            const subscriptionId = await subscriptionService.createFreeTrialForNewUser(userId);
            console.log(`[Access] createFreeTrialForNewUser returned: ${subscriptionId}`);
            
            if (subscriptionId) {
              // Re-fetch subscription after creation
              subscription = await this.repo.getSubscription(userId);
              console.log(`[Access] Free trial created for user ${userId}, subscription:`, subscription?.id, 'status:', subscription?.status);
            } else {
              console.log(`[Access] createFreeTrialForNewUser returned null (subscription may already exist)`);
            }
          } catch (createError) {
            console.error(`[Access] Failed to create free trial for user ${userId}:`, createError.message, createError.stack);
          }
        } else if (!subscription) {
          console.log(`[Access] User ${userId} has no subscription and balance ${balance} < 800 kopecks`);
        }
      } catch (walletError) {
        console.error(`[Access] Error checking wallet for user ${userId}:`, walletError.message, walletError.stack);
      }

      // If still no subscription after trying to create one
      if (!subscription || subscription.status !== 'active') {
        return {
          allowed: false,
          reason: 'no_subscription',
          remaining: 0
        };
      }
    }

    // Check usage limits based on plan
    const usage = await this.repo.getAudioUsage(userId);
    const limit = this.getAudioLimit(subscription.plan);

    return {
      allowed: usage.totalMinutes < limit,
      reason: usage.totalMinutes >= limit ? 'limit_exceeded' : null,
      remaining: Math.max(0, limit - usage.totalMinutes),
      used: usage.totalMinutes,
      limit: limit
    };
  }

  async checkMeditationAccess(userId) {
    const subscription = await this.repo.getSubscription(userId);

    // Basic meditation access - all users can meditate
    // Could add premium features later
    return {
      allowed: true,
      reason: null,
      features: subscription?.plan === 'premium' ?
        ['guided_meditations', 'advanced_sessions'] :
        ['basic_meditations']
    };
  }

  async checkChatAccess(userId) {
    const subscription = await this.repo.getSubscription(userId);

    // Разрешаем доступ если:
    // 1. Есть активная премиум подписка, или
    // 2. Есть активная 3-дневная пробная подписка
    const allowed = subscription &&
      subscription.status === 'active' &&
      (subscription.plan === 'premium' || subscription.plan === 'trial_3_days');

    return {
      allowed,
      reason: !subscription ? 'no_subscription' :
              subscription.status !== 'active' ? 'subscription_inactive' :
              !['premium', 'trial_3_days'].includes(subscription.plan) ? 'subscription_not_suitable' : 'allowed'
    };
  }

  getAudioLimit(plan) {
    switch (plan) {
      case 'premium':
        return 300; // 5 hours per month
      case 'trial_3_days':
        return 180; // 3 hours for 3-day trial
      case 'basic':
        return 60;  // 1 hour per month
      default:
        return 10;  // 10 minutes for free users
    }
  }
}

module.exports = new AccessService();
