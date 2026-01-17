import { toast } from "@/hooks/use-toast";

/**
 * Утилиты для показа уведомлений в приложении
 */

export const notifications = {
  /**
   * Уведомление об успешной оплате
   */
  paymentSuccess(amount: string) {
    toast({
      title: "✅ Оплата успешна",
      description: `Средства в размере ${amount} зачислены на ваш счет`,
      duration: 5000,
    });
  },

  /**
   * Уведомление о восстановлении сети
   */
  networkRestored() {
    toast({
      title: "🌐 Соединение восстановлено",
      description: "Теперь вы можете использовать все функции приложения",
      duration: 3000,
    });
  },

  /**
   * Уведомление о потере сети
   */
  networkLost() {
    toast({
      title: "📶 Нет подключения",
      description: "Некоторые функции могут быть недоступны",
      variant: "destructive",
      duration: 5000,
    });
  },

  /**
   * Уведомление об ошибке
   */
  error(title: string, description?: string) {
    toast({
      title: `❌ ${title}`,
      description,
      variant: "destructive",
      duration: 7000,
    });
  },

  /**
   * Уведомление об успешном действии
   */
  success(title: string, description?: string) {
    toast({
      title: `✅ ${title}`,
      description,
      duration: 4000,
    });
  },

  /**
   * Уведомление о загрузке данных
   */
  loading(title: string, description?: string) {
    toast({
      title: `⏳ ${title}`,
      description,
      duration: 3000,
    });
  },

  /**
   * Уведомление о том, что функция недоступна оффлайн
   */
  offlineFeature(feature: string) {
    toast({
      title: "📱 Оффлайн режим",
      description: `${feature} требует подключения к интернету`,
      variant: "destructive",
      duration: 5000,
    });
  },

  /**
   * Уведомление о кэшированных данных
   */
  cachedData(feature: string) {
    toast({
      title: "💾 Кэшированные данные",
      description: `Показаны последние сохраненные ${feature}`,
      duration: 3000,
    });
  },
};

// Глобальная функция для быстрого доступа
export const showNotification = notifications;
