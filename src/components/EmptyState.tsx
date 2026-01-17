import React from 'react';
import { Button } from './ui/button';
import { AlertCircle, WifiOff, RefreshCw, Database, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';
import { notifications } from '@/utils/notifications';

export type EmptyStateType =
  | 'no-network'
  | 'no-data'
  | 'error'
  | 'loading'
  | 'offline-available';

interface EmptyStateProps {
  type: EmptyStateType;
  title?: string;
  description?: string;
  onRetry?: () => void;
  lastUpdated?: Date;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  type,
  title,
  description,
  onRetry,
  lastUpdated
}) => {
  const getConfig = () => {
    switch (type) {
      case 'no-network':
        return {
          icon: <WifiOff className="h-8 w-8 text-muted-foreground" />,
          title: title || 'Нет подключения к интернету',
          description: description || 'Проверьте подключение и попробуйте снова',
          showRetry: true,
          variant: 'destructive' as const
        };

      case 'no-data':
        return {
          icon: <Database className="h-8 w-8 text-muted-foreground" />,
          title: title || 'Данные не загружены',
          description: description || 'Не удалось загрузить информацию',
          showRetry: true,
          variant: 'default' as const
        };

      case 'error':
        return {
          icon: <AlertCircle className="h-8 w-8 text-destructive" />,
          title: title || 'Произошла ошибка',
          description: description || 'Что-то пошло не так. Попробуйте снова',
          showRetry: true,
          variant: 'destructive' as const
        };

      case 'loading':
        return {
          icon: <Loader2 className="h-8 w-8 text-muted-foreground animate-spin" />,
          title: title || 'Загрузка...',
          description: description || 'Пожалуйста, подождите',
          showRetry: false,
          variant: 'default' as const
        };

      case 'offline-available':
        return {
          icon: <Database className="h-8 w-8 text-muted-foreground" />,
          title: title || 'Оффлайн режим',
          description: description || 'Показываем последние сохранённые данные',
          showRetry: false,
          variant: 'default' as const
        };

      default:
        return {
          icon: <AlertCircle className="h-8 w-8 text-muted-foreground" />,
          title: 'Неизвестное состояние',
          description: 'Что-то пошло не так',
          showRetry: true,
          variant: 'default' as const
        };
    }
  };

  const config = getConfig();

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center space-y-4">
      <Alert variant={config.variant} className="max-w-md">
        <div className="flex flex-col items-center space-y-4">
          {config.icon}
          <div>
            <h3 className="font-semibold text-lg mb-2">{config.title}</h3>
            <AlertDescription className="text-sm text-muted-foreground">
              {config.description}
            </AlertDescription>
            {lastUpdated && (
              <p className="text-xs text-muted-foreground mt-2">
                Последнее обновление: {lastUpdated.toLocaleString('ru-RU')}
              </p>
            )}
          </div>
          {config.showRetry && onRetry && (
            <Button
              onClick={() => {
                notifications.loading('Повторная попытка', 'Загружаем данные...');
                onRetry();
              }}
              variant="outline"
              size="sm"
              className="mt-4"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Повторить
            </Button>
          )}
        </div>
      </Alert>
    </div>
  );
};
