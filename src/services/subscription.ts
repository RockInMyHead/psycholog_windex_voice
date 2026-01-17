import { apiCall } from './api';

/**
 * Сервис для работы с подписками
 */
export const subscriptionService = {
  /**
   * Получить подписку пользователя
   */
  async getUserSubscription(userId: string) {
    return await apiCall(`/subscriptions/user/${encodeURIComponent(userId)}`);
  },

  /**
   * Создать подписку на чат
   */
  async createChatSubscription(userId: string) {
    return await apiCall('/subscriptions/chat', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },
};



