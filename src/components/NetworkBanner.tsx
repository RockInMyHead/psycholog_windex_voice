import React, { useState, useEffect } from 'react';
import { AlertTriangle, Wifi, WifiOff, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';
import { notifications } from '@/utils/notifications';

type NetworkStatus = 'online' | 'offline' | 'slow';

export const NetworkBanner: React.FC = () => {
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>('online');
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let wasOffline = false;
    let wasSlow = false;

    const updateNetworkStatus = () => {
      const online = navigator.onLine;

      if (!online) {
        if (!wasOffline) {
          notifications.networkLost();
          wasOffline = true;
        }
        setNetworkStatus('offline');
        setIsVisible(true);
        wasSlow = false;
        return;
      }

      // Проверяем скорость соединения (простая эвристика)
      if ('connection' in navigator) {
        const connection = (navigator as any).connection;
        if (connection) {
          const slowConnection = connection.effectiveType === 'slow-2g' ||
                               connection.effectiveType === '2g' ||
                               connection.downlink < 1;

          if (slowConnection) {
            if (!wasSlow) {
              notifications.error('Медленное соединение', 'Некоторые функции могут работать медленно');
              wasSlow = true;
            }
            setNetworkStatus('slow');
            setIsVisible(true);
            wasOffline = false;
            return;
          }
        }
      }

      // Сеть восстановлена
      if (wasOffline || wasSlow) {
        notifications.networkRestored();
      }

      setNetworkStatus('online');
      // Скрываем баннер через 2 секунды после восстановления
      setTimeout(() => setIsVisible(false), 2000);
      wasOffline = false;
      wasSlow = false;
    };

    // Начальная проверка
    updateNetworkStatus();

    // Слушаем изменения состояния сети
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);

    // Слушаем изменения качества соединения
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      if (connection) {
        connection.addEventListener('change', updateNetworkStatus);
      }
    }

    return () => {
      window.removeEventListener('online', updateNetworkStatus);
      window.removeEventListener('offline', updateNetworkStatus);

      if ('connection' in navigator) {
        const connection = (navigator as any).connection;
        if (connection) {
          connection.removeEventListener('change', updateNetworkStatus);
        }
      }
    };
  }, []);

  if (!isVisible) return null;

  const getBannerConfig = () => {
    switch (networkStatus) {
      case 'offline':
        return {
          variant: 'destructive' as const,
          icon: <WifiOff className="h-4 w-4" />,
          message: 'Оффлайн - показываем сохранённые данные'
        };
      case 'slow':
        return {
          variant: 'default' as const,
          icon: <Loader2 className="h-4 w-4 animate-spin" />,
          message: 'Медленное соединение - некоторые функции могут работать медленно'
        };
      case 'online':
        return {
          variant: 'default' as const,
          icon: <Wifi className="h-4 w-4" />,
          message: 'Подключение восстановлено - обновляем данные'
        };
      default:
        return null;
    }
  };

  const config = getBannerConfig();
  if (!config) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 p-2 md:p-4">
      <Alert variant={config.variant} className="border-l-4">
        <div className="flex items-center gap-2">
          {config.icon}
          <AlertDescription className="font-medium">
            {config.message}
          </AlertDescription>
        </div>
      </Alert>
    </div>
  );
};
