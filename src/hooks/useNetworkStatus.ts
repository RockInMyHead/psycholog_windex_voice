import { useState, useEffect } from 'react';

export type NetworkStatus = 'online' | 'offline' | 'slow';

export const useNetworkStatus = () => {
  const [status, setStatus] = useState<NetworkStatus>('online');
  const [isSlowConnection, setIsSlowConnection] = useState(false);

  useEffect(() => {
    const updateNetworkStatus = () => {
      const online = navigator.onLine;

      if (!online) {
        setStatus('offline');
        setIsSlowConnection(false);
        return;
      }

      // Проверяем скорость соединения
      if ('connection' in navigator) {
        const connection = (navigator as any).connection;
        if (connection) {
          const slowConnection = connection.effectiveType === 'slow-2g' ||
                               connection.effectiveType === '2g' ||
                               connection.downlink < 1;

          setIsSlowConnection(slowConnection);
          setStatus(slowConnection ? 'slow' : 'online');
          return;
        }
      }

      setStatus('online');
      setIsSlowConnection(false);
    };

    // Начальная проверка
    updateNetworkStatus();

    // Слушаем изменения
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);

    // Network Information API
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

  return {
    status,
    isOnline: status === 'online',
    isOffline: status === 'offline',
    isSlow: status === 'slow',
    isSlowConnection
  };
};
