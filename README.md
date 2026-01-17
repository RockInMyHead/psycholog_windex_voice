# Психолог — AI-powered психологическая помощь

**Психолог** — это современное веб-приложение для психологической помощи, сочетающее передовые технологии ИИ с традиционными методами психологической поддержки.

## 🚀 Возможности

### Для пользователей
- **Аудио звонки** с ИИ-психологом через Voice API
- **Текстовый чат** с персонализированными ответами
- **Медитации и аффирмации** для релаксации
- **Персональный профиль** с историей сессий
- **Подписки** с различными тарифными планами

### Для разработчиков
- **Модульная архитектура** с четким разделением ответственности
- **TypeScript + React** на фронтенде
- **Node.js + Express** на бэкенде
- **SQLite + Drizzle ORM** для данных
- **WebRTC + Voice API** для аудио
- **Полный тестовый coverage**

## 🏗️ Архитектура

```
├── Frontend (React + TypeScript + Vite)
│   ├── AudioCall.tsx — основной компонент звонков
│   ├── useVoiceAPI.ts — Voice API интеграция
│   ├── useLLM.ts — текстовый чат с ИИ
│   ├── audioUtils.ts — обработка аудио
│   └── ...
│
├── Backend (Node.js + Express)
│   ├── voice-sessions/ — управление Voice API сессиями
│   ├── audioCalls/ — учет звонков
│   ├── chat/ — текстовые сообщения
│   ├── payments/ — платежная система
│   ├── users/ — управление пользователями
│   └── ...
│
└── Database (SQLite + Drizzle)
    ├── users — пользователи и профили
    ├── voice_sessions — Voice API сессии
    ├── audio_calls — звонки
    ├── chat_messages — сообщения
    ├── payments — платежи
    └── ...
```

## 📚 Документация

### Основные модули

| Модуль | Назначение | Документация |
|--------|------------|--------------|
| **AudioCall.tsx** | Компонент аудио звонков | [docs/AudioCall.md](docs/AudioCall.md) |
| **useVoiceAPI.ts** | Voice API хук | [docs/useVoiceAPI.md](docs/useVoiceAPI.md) |
| **audioUtils.ts** | Аудио утилиты | [docs/audioUtils.md](docs/audioUtils.md) |
| **voice-sessions** | Управление сессиями | [docs/voice-sessions.md](docs/voice-sessions.md) |
| **audioCalls** | Учет звонков | [docs/audioCalls.md](docs/audioCalls.md) |
| **chat** | Текстовый чат | [docs/chat.md](docs/chat.md) |
| **payments** | Платежная система | [docs/payments.md](docs/payments.md) |
| **users** | Управление пользователями | [docs/users.md](docs/users.md) |

### Полная документация модулей

- **[docs/MODULES.md](docs/MODULES.md)** — подробный обзор всех модулей

## 🚀 Быстрый старт

### Системные требования

- **Node.js** 18+
- **npm** или **yarn**
- **SQLite** (включается автоматически)

### Установка

```bash
# Клонирование репозитория
git clone <repository-url>
cd psycholog

# Установка зависимостей
npm install

# Настройка переменных окружения
cp .env.example .env
# Отредактируйте .env файл

# Инициализация базы данных
npm run db:init

# Запуск в режиме разработки
npm run dev
```

### Переменные окружения

```bash
# База данных
DATABASE_URL="file:./data/app.db"

# Voice API
VOICE_CONTROL_URL="http://localhost:8080"
VOICE_API_KEY="your-voice-api-key"

# Аутентификация
JWT_SECRET="your-jwt-secret"
SESSION_SECRET="your-session-secret"

# Платежи (YooKassa)
YOOKASSA_SHOP_ID="your-shop-id"
YOOKASSA_SECRET_KEY="your-secret-key"

# Приложение
NODE_ENV="development"
PORT=3000
FRONTEND_URL="http://localhost:5173"
```

### Запуск сервисов

```bash
# Backend + Frontend одновременно
npm run dev

# Только backend
cd server && npm run dev

# Только frontend
npm run dev:frontend

# С тестами
npm test

# С тестами + coverage
npm run test:coverage
```

## 🔧 Основные скрипты

```bash
# Разработка
npm run dev              # Frontend + Backend
npm run dev:server       # Только backend
npm run dev:client       # Только frontend

# База данных
npm run db:init          # Инициализация
npm run db:generate      # Генерация миграций
npm run db:push          # Применение миграций
npm run db:studio        # Drizzle Studio

# Тестирование
npm test                 # Unit + Integration тесты
npm run test:e2e         # E2E тесты
npm run test:coverage    # С покрытием

# Качество кода
npm run lint             # ESLint
npm run lint:fix         # Автоисправление
npm run type-check       # TypeScript проверки

# Сборка
npm run build            # Production сборка
npm run preview          # Предпросмотр сборки

# Деплой
npm run deploy           # Продакшн деплой
```

## 🧪 Тестирование

### Структура тестов

```
tests/
├── unit/           # Unit тесты компонентов
├── integration/    # Integration тесты API
├── e2e/           # End-to-end тесты
│   ├── audio.spec.ts     # Аудио звонки
│   ├── chat.spec.ts      # Текстовый чат
│   ├── payments.spec.ts  # Платежи
│   └── wallet.spec.ts    # Кошелек
└── helpers/        # Тестовые утилиты
```

### Запуск тестов

```bash
# Все тесты
npm test

# С покрытием
npm run test:coverage

# Только E2E
npm run test:e2e

# Только определенный тест
npm test -- audio.spec.ts

# Watch режим
npm run test:watch
```

## 📊 Мониторинг и метрики

### Логирование

```javascript
// Структурированное логирование
logger.structuredLog('info', 'voice-sessions', 'Session created', null, {
  userId,
  sessionId,
  agentId
});

// Метрики
metrics.incrementCounter('voice_sessions_created');
metrics.recordTiming('chat_response_time', responseTime);
```

### Health checks

```bash
# Проверка здоровья API
curl http://localhost:3000/health

# Проверка БД
curl http://localhost:3000/health/database

# Проверка Voice API
curl http://localhost:3000/health/voice-api
```

## 🔒 Безопасность

- **JWT аутентификация** с refresh tokens
- **Bcrypt хэширование** паролей
- **Rate limiting** для защиты от DDoS
- **Input validation** через Joi схемы
- **CORS** конфигурация
- **Helmet** security headers

## 📈 Производительность

### Оптимизации

- **Кэширование** Redis для частых запросов
- **Connection pooling** для внешних API
- **Gzip compression** для ответов
- **Database indexing** для быстрого поиска
- **Lazy loading** компонентов React

### Бenchmarks

- **Response time**: < 100ms для API
- **Audio latency**: < 50ms для Voice API
- **Database queries**: < 10ms в среднем
- **Bundle size**: < 500KB gzipped

## 🚢 Деплой

### Production окружение

```bash
# Сборка
npm run build

# Запуск
NODE_ENV=production npm start

# Или через PM2
npm run pm2:start
```

### Docker

```bash
# Сборка образа
docker build -t psycholog .

# Запуск
docker run -p 3000:3000 psycholog
```

### Nginx конфигурация

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend (статические файлы)
    location / {
        proxy_pass http://localhost:5173;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 🤝 Контрибьютинг

### Code style

- **ESLint + Prettier** для форматирования
- **Husky** для pre-commit хуков
- **Commitlint** для сообщений коммитов

### Workflow

1. Fork репозитория
2. Создать feature branch
3. Написать тесты
4. Реализовать функциональность
5. Запустить все тесты
6. Создать Pull Request

### Coding standards

```typescript
// Используйте интерфейсы для типизации
interface User {
  id: string;
  email: string;
  name: string;
}

// Асинхронные функции с try/catch
async function processUser(userId: string): Promise<User> {
  try {
    const user = await usersService.getUser(userId);
    return user;
  } catch (error) {
    logger.error('Failed to process user', { userId, error });
    throw error;
  }
}

// Структурированное логирование
logger.structuredLog('info', 'users', 'User processed', null, {
  userId,
  processingTime: Date.now() - startTime
});
```

## 📄 Лицензия

MIT License — см. [LICENSE](LICENSE) файл.

## 📞 Поддержка

- **Issues**: [GitHub Issues](https://github.com/your-org/psycholog/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-org/psycholog/discussions)
- **Email**: support@psycholog.app

## 🙏 Благодарности

- **OpenAI** за GPT модели
- **YooKassa** за платежную систему
- **Voice API** провайдеру
- **React & TypeScript** сообществам

---

**Психолог** — это не просто приложение, а шаг к доступной психологической помощи для всех! 💙