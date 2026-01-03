# 🏗️ Архитектура проекта Zen Mind Mate

**ИИ-психолог Марк - профессиональная психологическая поддержка через искусственный интеллект**

## 📋 Обзор

Zen Mind Mate - это веб-приложение, предоставляющее психологическую поддержку через ИИ-психолога Марка. Платформа включает текстовый чат, голосовые сессии, медитации и вдохновляющие цитаты с системой оплаты по кошельку.

## 🏛️ Общая архитектура

### 🏗️ Архитектурный паттерн: SPA + API Backend

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   🌐 Frontend   │    │   🔌 Backend    │    │   🗄️ Database   │
│   React SPA     │◄──►│   Node.js API  │◄──►│   SQLite        │
│   TypeScript    │    │   Express       │    │   Drizzle ORM   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
       │                        │                        │
       ▼                        ▼                        ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   🎨 UI/UX      │    │   🤖 AI Services │    │   💰 Payments   │
│   Shadcn/ui     │    │   OpenAI GPT-4o │    │   YooKassa       │
│   Tailwind CSS  │    │   Whisper STT   │    │   Webhooks       │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### 🏗️ Архитектурные принципы

- **Frontend-First**: React SPA с современным UX
- **API-First**: RESTful API с четкими контрактами
- **Microservices-подход**: Разделение ответственности
- **Event-Driven**: Реактивные обновления состояния
- **Progressive Enhancement**: Graceful degradation

## 📁 Монорепо структура для долгосрочной поддержки

### 🏗️ **Архитектурные принципы монорепо:**

```
zen-mind-mate/                          # Корень проекта
├── 📁 src/                            # Frontend (React + TypeScript)
│   ├── 📱 pages/                      # Страницы приложения
│   ├── 🧩 components/                 # Переиспользуемые компоненты
│   ├── 🎣 hooks/                      # Пользовательские хуки
│   ├── 🔧 services/                   # Сервисы API (единственная точка доступа)
│   ├── 🎭 contexts/                   # React контексты
│   └── 🎨 styles/                     # Стилизация
│
├── 📁 server/                         # Backend (Express)
│   ├── 🚀 app.js                      # Главный сервер
│   ├── 💾 database.js                 # Бизнес-логика
│   ├── 📝 logger.js                   # Логирование
│   └── 🧠 services/                   # Внешние интеграции
│
├── 📦 shared/                         # Общие типы и контракты
│   └── 🔗 contracts/                  # DTO и Entity определения
│       └── 📋 index.ts                # Все общие типы (без зависимостей)
│
├── 📦 packages/                       # Переиспользуемые пакеты
│   └── 🗃️ database/                   # БД схема и миграции
│
├── 🛠️ tools/                          # Инструменты разработки
│   ├── 🐳 docker/                     # Docker конфигурации
│   ├── 📋 scripts/                    # Скрипты развертывания
│   └── 🧪 e2e/                        # E2E тесты
│
├── 📚 docs/                           # Документация
│   ├── 📋 ARCHITECTURE.md            # Эта архитектура
│   ├── 🚀 DEPLOY.md                  # Инструкции развертывания
│   └── 🔌 API.md                     # API документация
│
├── 📦 package.json                    # Root конфигурация монорепо
├── 🐳 docker-compose.yml             # Разработка с Docker
├── 🧪 turbo.json                     # Turbo монрепо конфиг
├── 📋 nx.json                        # Nx workspace конфиг
├── 🧹 nx.json                        # ESLint конфигурация
└── 🎨 prettier.config.js             # Prettier конфигурация
```

### 🎯 **Преимущества монорепо:**

- **📦 Вертикальные слайсы** - каждая фича живет в одном месте
- **🔄 Code sharing** - общие компоненты без дублирования
- **🚀 Независимый деплой** - apps могут деплоиться отдельно
- **🧪 Монолитное тестирование** - интеграционные тесты
- **📈 Масштабируемость** - легкое добавление новых apps/packages
- **⚡ Быстрая разработка** - hot reload для всех apps
- **🔒 Type safety** - разделяемые типы между frontend/backend

## 🔗 Правила импортов и границы слоев

### 📏 **Строгие правила импортов (для поддерживаемости):**

#### **Frontend (src/) может импортировать:**
```typescript
✅ src/*           // Собственные модули
✅ shared/*        // Общие типы и контракты
❌ server/*        // ЗАПРЕЩЕНО: прямой импорт backend
❌ node_modules с server зависимостями
```

#### **Backend (server/) может импортировать:**
```typescript
✅ server/*        // Собственные модули
✅ shared/*        // Общие типы и контракты
❌ src/*           // ЗАПРЕЩЕНО: прямой импорт frontend
```

#### **Shared (shared/) НЕ импортирует ничего:**
```typescript
✅ Только стандартная библиотека TypeScript
❌ src/*           // Никаких зависимостей от React
❌ server/*        // Никаких зависимостей от Express
❌ node_modules    // Только встроенные типы
```

### 🔍 **Быстрая проверка границ (джун сможет):**
```bash
# Найти запрещенные импорты
find . -name "*.ts" -o -name "*.tsx" | xargs grep -n "from \"\.\./server" || echo "✅ Серверные импорты в src/ не найдены"
find . -name "*.ts" -o -name "*.js" | xargs grep -n "from \"\.\./src" || echo "✅ Фронтенд импорты в server/ не найдены"
```

### 🎯 **Преимущества строгих границ:**
- **Быстрая ориентация** - джун сразу понимает где что лежит
- **Независимые изменения** - frontend и backend можно менять отдельно
- **Четкие контракты** - shared содержит единую правду по типам
- **Легкое тестирование** - каждый слой тестируется независимо
- **Масштабируемость** - можно добавить mobile app или новый backend

## 📦 Shared Contracts - единая правда по типам

### 🎯 **Назначение shared/contracts/:**
```
shared/contracts/index.ts содержит:
├── 📋 Entity типы     # Как хранится в БД
├── 🔄 DTO типы        # Что передается по API
├── ✅ Схемы валидации # Joi schemas для runtime
└── 📊 Константы       # Общие для всех слоев
```

### 📋 **Минимальный набор сущностей:**

#### **Базовые Entity (из ER-диаграммы):**
- `User` - пользователь системы
- `Wallet` - кошелек пользователя
- `WalletTransaction` - транзакции кошелька
- `ChatSession` - сессия чата
- `ChatMessage` - сообщения чата
- `AudioCall` - аудио звонки
- `MeditationSession` - сессии медитаций
- `Quote` & `QuoteView` - цитаты и просмотры
- `UserStats` - статистика пользователя
- `Subscription` - подписки

#### **API DTOs (запросы/ответы):**
```typescript
// Аутентификация
LoginRequest, RegisterRequest, AuthResponse

// Чат
CreateChatSessionRequest, SendMessageRequest, ChatMessageResponse

// Кошелек
WalletInfo, TopupRequest, DebitRequest, DebitResponse

// Аудио
CreateAudioCallRequest, AudioCallResponse, TranscriptionResponse

// Платежи
CreatePaymentRequest, PaymentResponse

// Профиль
UserProfile, UpdateProfileRequest
```

### 🔄 **Принцип Entity vs DTO:**
```typescript
// Entity = как хранится в БД (полные данные)
interface User {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;  // Только на backend
  createdAt: Date;
  updatedAt: Date;
}

// DTO = что передается по API (безопасные данные)
interface AuthResponse {
  user: {
    id: string;
    name: string;
    email: string;
    // Без passwordHash, createdAt, updatedAt
  };
  sessionId: string;
}
```

### ✅ **Где использовать shared contracts:**

#### **Frontend (src/):**
```typescript
import { User, ChatMessageResponse, WalletInfo } from '../../shared/contracts';

// Типизация API ответов
const wallet: WalletInfo = await api.getWallet(userId);

// Типизация компонентов
interface ChatProps {
  messages: ChatMessageResponse[];
  onSend: (content: string) => void;
}
```

#### **Backend (server/):**
```typescript
import { User, ChatMessage, DebitRequest } from '../shared/contracts';

// Типизация бизнес-логики
function createChatMessage(data: SendMessageRequest): ChatMessage {
  return {
    id: generateId(),
    sessionId: data.sessionId,
    userId: data.userId,
    content: data.content,
    role: data.role,
    timestamp: new Date()
  };
}

// Валидация входных данных
const { error } = debitWalletSchema.validate(req.body);
if (error) return res.status(400).json({ error: error.message });
```

## 🔧 API Layer - единственная точка доступа

### 🎯 **src/services/api.ts - официальный шлюз frontend к backend**

#### **Принцип единственной точки доступа:**
```typescript
// ✅ ПРАВИЛЬНО: Все через api.ts
import { chatApi, walletApi, audioApi } from '../services/api';

// В компонентах
const messages = await chatApi.getMessages(sessionId);
const wallet = await walletApi.getWallet(userId);
const transcription = await audioApi.transcribeAudio(blob);

// ❌ ЗАПРЕЩЕНО: Прямые fetch() в компонентах
const response = await fetch('/api/chat/messages', {
  method: 'POST',
  body: JSON.stringify(data)
});
```

#### **Организация сервисов в api.ts:**
```typescript
// src/services/api.ts
export const chatApi = {
  createSession: (userId: string, title?: string) =>
    apiCall('/chat/sessions', { method: 'POST', body: { userId, title } }),

  sendMessage: (sessionId: string, userId: string, content: string) =>
    apiCall('/chat/messages', { method: 'POST', body: { sessionId, userId, content, role: 'user' } }),

  getMessages: (sessionId: string, limit = 50) =>
    apiCall(`/chat/sessions/${sessionId}/messages?limit=${limit}`)
};

export const walletApi = {
  getWallet: (userId: string) =>
    apiCall(`/wallet?userId=${userId}`),

  topUp: (userId: string, amount: number, meta?: any) =>
    apiCall('/wallet/topup', { method: 'POST', body: { userId, amount, meta } }),

  debit: (userId: string, amount: number, reason: string, idempotencyKey: string) =>
    apiCall('/wallet/debit', { method: 'POST', body: { userId, amount, reason, idempotencyKey } })
};

export const audioApi = {
  createCall: (userId: string) =>
    apiCall('/audio-calls', { method: 'POST', body: { userId } }),

  endCall: (callId: string, duration: number) =>
    apiCall(`/audio-calls/${callId}/end`, { method: 'PUT', body: { duration } }),

  transcribe: (audioBlob: Blob) => {
    const formData = new FormData();
    formData.append('file', audioBlob);
    return apiCall('/audio/transcriptions', { method: 'POST', body: formData });
  },

  generateSpeech: (text: string, voice = 'alloy') =>
    apiCall('/audio/speech', { method: 'POST', body: { text, voice } })
};

export const authApi = {
  login: (email: string, password: string) =>
    apiCall('/auth/login', { method: 'POST', body: { email, password } }),

  register: (email: string, password: string, name: string) =>
    apiCall('/auth/register', { method: 'POST', body: { email, password, name } }),

  logout: () => apiCall('/auth/logout', { method: 'POST' }),

  getSession: () => apiCall('/auth/session')
};
```

#### **Типизация API ответов:**
```typescript
// Использование shared contracts для типизации
import {
  ChatMessageResponse,
  WalletInfo,
  AudioCallResponse,
  AuthResponse
} from '../../shared/contracts';

// Типизированные ответы
const messages: ChatMessageResponse[] = await chatApi.getMessages(sessionId);
const wallet: WalletInfo = await walletApi.getWallet(userId);
const call: AudioCallResponse = await audioApi.createCall(userId);
const auth: AuthResponse = await authApi.login(email, password);
```

#### **Error handling в api.ts:**
```typescript
// Централизованная обработка ошибок
async function apiCall(endpoint: string, options: RequestInit = {}): Promise<any> {
  try {
    const response = await fetch(buildApiUrl(endpoint), {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      credentials: 'include'
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Network error' }));
      throw new Error(error.message || `HTTP ${response.status}`);
    }

    return response.json();
  } catch (error) {
    console.error(`API call failed: ${endpoint}`, error);
    throw error;
  }
}
```

#### **Преимущества единственной точки доступа:**
- **🎯 Единая ответственность** - один файл для всех API вызовов
- **🔄 Переиспользование** - общие настройки (auth, error handling)
- **📝 Логирование** - централизованный мониторинг API
- **🧪 Тестируемость** - легко мокать API в тестах
- **🔧 Поддерживаемость** - изменения в одном месте

## 📏 Организация кода по вертикальным слайсам

### 🎯 **Принцип вертикальных слайсов:**

Каждая фича живет в своем "вертикальном слайсе" - от UI до базы данных:

```
features/
├── 🔐 auth/                          # Аутентификация
│   ├── web/                          # Frontend компоненты
│   ├── api/                          # Backend endpoints
│   └── shared/                       # Общие типы/валидации
│
├── 💬 chat/                          # Чат с ИИ
│   ├── web/                          # UI чата
│   ├── api/                          # API чата
│   └── shared/                       # Типы сообщений
│
├── 📞 voice/                         # Голосовые функции
│   ├── web/                          # UI звонков
│   ├── api/                          # API аудио
│   └── shared/                       # Типы аудио
│
└── 💰 payments/                      # Платежи
    ├── web/                          # UI кошелька
    ├── api/                          # API платежей
    └── shared/                       # Типы платежей
```

### 🔧 **Единые импорты и алиасы путей**

#### **TypeScript Path Mapping (tsconfig.json):**
```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"],
      "@shared/*": ["../../packages/shared/src/*"],
      "@database/*": ["../../packages/database/src/*"],
      "@features/*": ["../../features/*"]
    }
  }
}
```

#### **Vite Aliases (vite.config.ts):**
```typescript
import { defineConfig } from 'vite'
import path from 'path'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@shared': path.resolve(__dirname, '../../packages/shared/src'),
      '@database': path.resolve(__dirname, '../../packages/database/src'),
      '@features': path.resolve(__dirname, '../../features')
    }
  }
})
```

#### **Примеры импортов:**

```typescript
// ✅ Правильные импорты
import { User } from '@shared/types/user'
import { validatePayment } from '@shared/validations/payment'
import { ChatService } from '@features/chat/api/chat-service'
import { useAuth } from '@features/auth/web/hooks/use-auth'

// ❌ Неправильные импорты (запрещены)
import { User } from '../../../../packages/shared/src/types/user'
import { ChatService } from '../../features/chat/api/chat-service'
```

## 📱 Frontend Architecture (React SPA)

```
apps/web/
├── 📄 index.html                      # Точка входа
├── 🔧 vite.config.ts                  # Конфигурация сборки
├── 📦 package.json                    # Зависимости
└── 📁 src/
    ├── 📱 pages/                      # Страницы приложения
    │   ├── Index.tsx                 # Главная страница
    │   ├── Auth.tsx                  # Авторизация/Регистрация
    │   ├── Chat.tsx                  # Текстовый чат с ИИ
    │   ├── AudioCall.tsx             # Голосовые сессии
    │   ├── Meditations.tsx           # Галерея медитаций
    │   ├── Quotes.tsx                # Цитаты и аффирмации
    │   ├── Profile.tsx               # Личный кабинет
    │   └── Subscription.tsx          # Пополнение кошелька
    │
    ├── 🧩 components/                 # Переиспользуемые компоненты
    │   ├── Navigation.tsx            # Навигационная панель
    │   └── ui/                       # Базовые UI компоненты
    │       ├── button.tsx
    │       ├── card.tsx
    │       └── input.tsx
    │
    ├── 🎣 hooks/                     # Пользовательские хуки
    │   ├── useTTS.ts                 # Синтез речи
    │   ├── useTranscription.ts       # Распознавание речи
    │   ├── useLLM.ts                 # Работа с ИИ
    │   ├── useVAD.ts                 # Обнаружение голоса
    │   ├── useAudioCapture.ts        # Захват аудио
    │   ├── useBrowserSTT.ts          # Браузерное STT
    │   └── useOpenAISTT.ts           # OpenAI STT
    │
├── 🔧 services/                  # Сервисы API
│   ├── api.ts                    # Основной API клиент (backend-only)
│   └── payment.ts                # Платежные сервисы
│   # ❌ ЗАПРЕЩЕНО: Любая прямая интеграция OpenAI
    │
    ├── 🎭 contexts/                  # React контексты
    │   └── AuthContext.tsx           # Контекст аутентификации
    │
    └── 🎨 styles/                    # Стилизация
        ├── index.css                 # Глобальные стили
        └── components/               # Компонентные стили
```

### 🔧 Backend Architecture (Express API)

```
apps/api/
├── 🚀 app.js                         # Главный Express сервер
│   ├── 🔐 middleware/auth.js         # Аутентификация
│   ├── 🛡️  middleware/validation.js  # Валидация
│   ├── 📊 routes/                    # API маршруты
│   │   ├── auth.js                   # Аутентификация
│   │   ├── chat.js                   # Чат endpoints
│   │   ├── audio.js                  # Аудио endpoints
│   │   └── payments.js               # Платежи
│   ├── 🧠 services/                  # Бизнес-логика
│   │   ├── openai.js                 # OpenAI интеграция
│   │   ├── payments.js               # YooKassa интеграция
│   │   └── users.js                  # Управление пользователями
│   └── 📝 logger.js                  # Централизованное логирование
│
├── 💾 database.js                    # Drizzle ORM конфигурация
├── 📦 package.json                   # Зависимости
├── 🐳 Dockerfile                     # Docker образ
└── ⚙️ ecosystem.config.js            # PM2 конфигурация
```

### 🔗 Shared Packages (Общие компоненты)

```
packages/shared/
├── 📋 package.json                   # Пакетная конфигурация
├── 📊 types/                         # TypeScript типы
│   ├── user.ts                       # Типы пользователей
│   ├── chat.ts                       # Типы чата
│   ├── audio.ts                      # Типы аудио
│   └── payment.ts                    # Типы платежей
│
├── ✅ validations/                   # Joi схемы валидации
│   ├── user.schema.js               # Валидация пользователей
│   ├── chat.schema.js               # Валидация чата
│   └── payment.schema.js            # Валидация платежей
│
├── 🔗 constants/                     # Константы
│   ├── api-endpoints.ts             # API эндпоинты
│   ├── error-codes.ts               # Коды ошибок
│   └── limits.ts                    # Лимиты и ограничения
│
└── 🧰 utils/                         # Общие утилиты
    ├── date.ts                       # Работа с датами
    ├── crypto.ts                     # Криптография
    └── validation.ts                 # Валидационные хелперы
```

### 🗃️ Database Package (База данных)

```
packages/database/
├── 📋 package.json                   # Конфигурация пакета
├── 📊 schema.ts                      # Drizzle ORM схема
│   ├── tables/                       # Определения таблиц
│   │   ├── users.ts                  # Таблица пользователей
│   │   ├── chat-sessions.ts          # Чат сессии
│   │   ├── audio-calls.ts            # Аудио звонки
│   │   └── wallet.ts                 # Кошелек
│   └── index.ts                      # Экспорт всей схемы
│
├── 🔄 migrations/                    # Миграции БД
│   ├── 001_initial.ts               # Начальная схема
│   ├── 002_wallet_system.ts         # Система кошелька
│   └── 003_payment_idempotency.ts   # Идемпотентность платежей
│
├── 🧩 seeders/                       # Начальные данные
│   ├── quotes.ts                     # Цитаты
│   └── meditations.ts               # Медитации
│
└── 🧰 utils/                         # DB утилиты
    ├── connection.ts                 # Подключение к БД
    └── helpers.ts                    # Вспомогательные функции
```

## 🗄️ ER-диаграмма базы данных

```mermaid
erDiagram
    USERS ||--o{ CHAT_SESSIONS : creates
    USERS ||--o{ AUDIO_CALLS : makes
    USERS ||--o{ MEDITATION_SESSIONS : completes
    USERS ||--o{ QUOTE_VIEWS : views
    USERS ||--o{ USER_STATS : tracks
    USERS ||--o{ WALLETS : owns
    USERS ||--o{ SUBSCRIPTIONS : has

    CHAT_SESSIONS ||--o{ CHAT_MESSAGES : contains
    CHAT_SESSIONS }o--|| USERS : belongs_to

    CHAT_MESSAGES }o--|| CHAT_SESSIONS : belongs_to
    CHAT_MESSAGES }o--|| USERS : sent_by

    AUDIO_CALLS }o--|| USERS : made_by

    MEDITATION_SESSIONS }o--|| USERS : completed_by

    QUOTES ||--o{ QUOTE_VIEWS : viewed_by
    QUOTE_VIEWS }o--|| USERS : viewed_by
    QUOTE_VIEWS }o--|| QUOTES : of_quote

    USER_STATS }o--|| USERS : of_user

    WALLETS }o--|| USERS : owned_by
    WALLETS ||--o{ WALLET_TRANSACTIONS : has

    WALLET_TRANSACTIONS }o--|| WALLETS : belongs_to

    SUBSCRIPTIONS }o--|| USERS : owned_by

    %% Новые таблицы для идемпотентности платежей
    PENDING_PAYMENTS }o--|| USERS : belongs_to
    PROCESSED_WEBHOOK_EVENTS ||--o{ WALLET_TRANSACTIONS : tracks

    %% Детальная структура таблиц
    USERS {
        string id PK
        string name
        string email UK
        string avatar
        string password_hash
        timestamp created_at
        timestamp updated_at
    }

    CHAT_SESSIONS {
        string id PK
        string user_id FK
        string title
        timestamp started_at
        timestamp ended_at
        integer message_count
        timestamp created_at
    }

    CHAT_MESSAGES {
        string id PK
        string session_id FK
        string user_id FK
        text content
        string role "user|assistant"
        timestamp timestamp
    }

    AUDIO_CALLS {
        string id PK
        string user_id FK
        timestamp started_at
        timestamp ended_at
        integer duration
        string status "completed|missed|cancelled"
        text notes
        timestamp created_at
    }

    MEDITATION_SESSIONS {
        string id PK
        string user_id FK
        string meditation_title
        integer duration
        timestamp completed_at
        integer rating "1-5"
        text notes
        timestamp created_at
    }

    QUOTES {
        string id PK
        text text
        string author
        string category
        timestamp created_at
    }

    QUOTE_VIEWS {
        string id PK
        string user_id FK
        string quote_id FK
        timestamp viewed_at
        boolean liked
    }

    USER_STATS {
        string id PK
        string user_id FK UK
        integer total_chat_sessions
        integer total_audio_calls
        integer total_meditation_minutes
        integer total_quotes_viewed
        timestamp last_activity
        timestamp created_at
        timestamp updated_at
    }

    WALLETS {
        string id PK
        string user_id FK UK
        decimal balance
        timestamp created_at
        timestamp updated_at
    }

    WALLET_TRANSACTIONS {
        string id PK
        string wallet_id FK
        string type "credit|debit"
        decimal amount
        string reason "voice_call|chat|topup"
        string description
        string idempotency_key UK "Уникальный ключ идемпотентности"
        timestamp created_at
    }

    SUBSCRIPTIONS {
        string id PK
        string user_id FK
        string plan "free_trial|paid"
        string status "active|inactive"
        string yookassa_payment_id
        timestamp started_at
        timestamp expires_at
        boolean auto_renew
        integer audio_sessions_limit
        integer audio_sessions_used
        boolean meditation_access
        integer free_sessions_remaining
        timestamp created_at
        timestamp updated_at
    }

    PENDING_PAYMENTS {
        string id PK
        string yookassa_payment_id UK
        string user_id FK
        decimal amount
        string plan
        string idempotency_key UK "Гарантия уникальности"
        string status "pending|completed|failed"
        timestamp created_at
        timestamp updated_at
    }

    PROCESSED_WEBHOOK_EVENTS {
        string id PK
        string event_id UK "ID события YooKassa"
        timestamp processed_at
        timestamp created_at
    }
```

### 🔗 Связи и зависимости

#### **Основные отношения:**
- **1:N** - Один пользователь может иметь множество сессий, звонков, медитаций
- **1:1** - Один пользователь имеет одну статистику, один кошелек
- **N:M** - Пользователи могут просматривать множество цитат (через QUOTE_VIEWS)

#### **Каскадные операции:**
- Удаление пользователя → удаление всех связанных данных
- Удаление сессии → удаление всех сообщений
- Удаление цитаты → удаление всех просмотров

## ⚙️ Конфигурация монорепо

### 📦 **Root package.json:**

```json
{
  "name": "zen-mind-mate",
  "private": true,
  "workspaces": [
    "apps/*",
    "packages/*",
    "tools/*"
  ],
  "scripts": {
    "build": "turbo run build",
    "dev": "turbo run dev",
    "test": "turbo run test",
    "lint": "turbo run lint",
    "clean": "turbo run clean",
    "graph": "nx graph"
  },
  "devDependencies": {
    "@nx/workspace": "^16.0.0",
    "turbo": "^1.10.0",
    "prettier": "^3.0.0",
    "eslint": "^8.0.0"
  }
}
```

### 🧪 **Turbo конфигурация (turbo.json):**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["**/.env.*local"],
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", "!.next/cache/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "test": {
      "dependsOn": ["build"],
      "inputs": ["src/**/*.tsx", "src/**/*.ts", "test/**/*.ts", "test/**/*.tsx"]
    },
    "lint": {
      "dependsOn": ["^build"]
    },
    "clean": {}
  }
}
```

### 📋 **Nx конфигурация (nx.json):**

```json
{
  "namedInputs": {
    "default": ["{projectRoot}/**/*", "sharedGlobals"],
    "production": [
      "default",
      "!{projectRoot}/**/?(*.)+(spec|test).[jt]s?(x)?(.snap)",
      "!{projectRoot}/tsconfig.spec.json",
      "!{projectRoot}/jest.config.[jt]s",
      "!{projectRoot}/.eslintrc.json"
    ],
    "sharedGlobals": []
  },
  "targetDefaults": {
    "build": {
      "dependsOn": ["^build"],
      "inputs": ["production", "^production"],
      "cache": true
    },
    "test": {
      "inputs": ["default", "^production", "{workspaceRoot}/jest.preset.js"],
      "cache": true
    }
  },
  "plugins": [
    {
      "plugin": "@nx/vite/plugin",
      "options": {
        "buildTargetName": "build",
        "serveTargetName": "serve",
        "testTargetName": "test",
        "lintTargetName": "lint"
      }
    }
  ]
}
```

### 🐳 **Docker Compose для разработки:**

```yaml
version: '3.8'

services:
  # База данных
  db:
    image: sqlite3:latest
    volumes:
      - ./data:/data
    ports:
      - "3306:3306"

  # Backend API
  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=development
      - DATABASE_URL=file:/data/app.db
    depends_on:
      - db
    volumes:
      - ./apps/api:/app
      - /app/node_modules

  # Frontend
  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=development
    depends_on:
      - api
    volumes:
      - ./apps/web:/app
      - /app/node_modules

  # PgAdmin (для отладки БД)
  pgadmin:
    image: dpage/pgadmin4
    ports:
      - "5050:80"
    environment:
      - PGADMIN_DEFAULT_EMAIL=admin@zenmindmate.com
      - PGADMIN_DEFAULT_PASSWORD=admin
```

## 🛠️ Инструменты разработки

### 🚀 **Скрипты разработки:**

```bash
# Установка всех зависимостей
npm install

# Разработка (все apps одновременно)
npm run dev

# Сборка всех apps
npm run build

# Тестирование всех apps
npm run test

# Линтинг всех apps
npm run lint

# Очистка всех build artifacts
npm run clean

# Граф зависимостей
npm run graph
```

### 🔧 **Индивидуальные команды:**

```bash
# Только frontend
cd apps/web && npm run dev

# Только backend
cd apps/api && npm run dev

# Только база данных
cd packages/database && npm run migrate

# Только общие пакеты
cd packages/shared && npm run build
```

### 📦 **Публикация пакетов:**

```bash
# Сборка и публикация shared пакета
cd packages/shared
npm version patch
npm publish

# Сборка и публикация database пакета
cd packages/database
npm version patch
npm publish
```

## 🔄 Data Flow Architecture

### 📡 API Communication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend (React)
    participant BE as Backend (Express)
    participant DB as Database (SQLite)
    participant AI as OpenAI API

    U->>FE: User Action (click, voice)
    FE->>BE: API Request (/api/chat)
    BE->>DB: Query User Data
    DB-->>BE: User Profile & History
    BE->>AI: AI Request with Context
    AI-->>BE: AI Response
    BE->>DB: Save Message/Transaction
    DB-->>BE: Confirmation
    BE-->>FE: API Response
    FE-->>U: UI Update
```

### 🎤 Audio Call Flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant BE as Backend
    participant STT as OpenAI Whisper
    participant TTS as OpenAI TTS
    participant DB as Database

    U->>FE: Start Audio Call
    FE->>BE: Create Call Session
    BE->>DB: Save Call Record
    DB-->>BE: Call ID
    BE-->>FE: Call Started

    loop Voice Conversation
        FE->>STT: Audio → Text
        STT-->>FE: Transcription
        FE->>BE: Send Message
        BE->>AI: Process with Context
        AI-->>BE: AI Response
        BE->>TTS: Text → Audio
        TTS-->>BE: Audio Stream
        BE-->>FE: Audio Response
        FE->>U: Play Audio
    end

    U->>FE: End Call
    FE->>BE: End Call Session
    BE->>DB: Update Call Duration
    DB-->>BE: Final Stats
    BE-->>FE: Call Completed
```

## 🎯 User Stories

### 👤 **Основные пользовательские сценарии**

#### **EPIC: Регистрация и аутентификация**
- **US-001**: Как новый пользователь, я хочу зарегистрироваться, чтобы получить доступ к психологической поддержке
- **US-002**: Как зарегистрированный пользователь, я хочу войти в систему, чтобы продолжить работу с приложением
- **US-003**: Как пользователь, я хочу восстановить пароль, если забуду его
- **US-004**: Как пользователь, я хочу выйти из системы, чтобы защитить свои данные

#### **EPIC: Текстовый чат с ИИ-психологом**
- **US-005**: Как пользователь, я хочу начать новый чат с Марком, чтобы получить психологическую поддержку
- **US-006**: Как пользователь, я хочу продолжить предыдущий разговор, чтобы сохранить контекст
- **US-007**: Как пользователь, я хочу видеть историю моих чатов, чтобы отслеживать прогресс
- **US-008**: Как пользователь, я хочу удалить чат, если он больше не нужен

#### **EPIC: Голосовые сессии**
- **US-009**: Как пользователь, я хочу начать голосовую сессию с Марком, чтобы получить поддержку голосом
- **US-010**: Как пользователь, я хочу видеть статус сессии (готов, слушает, говорит, думает)
- **US-011**: Как пользователь, я хочу завершить сессию, когда разговор окончен
- **US-012**: Как пользователь, я хочу видеть историю голосовых звонков с длительностью

#### **EPIC: Медитации**
- **US-013**: Как пользователь, я хочу просмотреть доступные медитации, чтобы выбрать подходящую
- **US-014**: Как пользователь, я хочу начать медитацию, чтобы расслабиться
- **US-015**: Как пользователь, я хочу видеть прогресс медитации и оставшееся время
- **US-016**: Как пользователь, я хочу завершить медитацию и оценить её
- **US-017**: Как пользователь, я хочу видеть статистику по медитациям

#### **EPIC: Цитаты и аффирмации**
- **US-018**: Как пользователь, я хочу читать вдохновляющие цитаты, чтобы улучшить настроение
- **US-019**: Как пользователь, я хочу ставить лайки цитатам, которые мне нравятся
- **US-020**: Как пользователь, я хочу фильтровать цитаты по категориям
- **US-021**: Как пользователь, я хочу видеть мои любимые цитаты в отдельном разделе

#### **EPIC: Система кошелька**
- **US-022**: Как пользователь, я хочу пополнить баланс, чтобы получить доступ к платным услугам
- **US-023**: Как пользователь, я хочу видеть текущий баланс и историю транзакций
- **US-024**: Как пользователь, я хочу понимать стоимость каждой услуги
- **US-025**: Как пользователь, я хочу видеть сколько средств потратил на каждой услуге

#### **EPIC: Персонализация и профиль**
- **US-026**: Как пользователь, я хочу заполнить профиль, чтобы Марк лучше понимал меня
- **US-027**: Как пользователь, я хочу видеть свою статистику использования приложения
- **US-028**: Как пользователь, я хочу изменять настройки приложения
- **US-029**: Как пользователь, я хочу видеть персональные рекомендации от Марка

#### **EPIC: Доступность и UX**
- **US-030**: Как пользователь с ограниченными возможностями, я хочу использовать приложение с клавиатурой
- **US-031**: Как пользователь мобильного устройства, я хочу удобный интерфейс на маленьком экране
- **US-032**: Как пользователь с медленным интернетом, я хочу, чтобы приложение работало оффлайн
- **US-033**: Как пользователь, я хочу получать уведомления о новых функциях

### 🏆 **Приоритизация User Stories**

#### **MVP (Minimum Viable Product):**
1. US-001, US-002 (Регистрация/Вход)
2. US-005, US-006 (Базовый чат)
3. US-009, US-010 (Голосовые сессии)
4. US-018, US-019 (Цитаты)
5. US-022, US-023 (Кошелек)

#### **Phase 1 (Базовый функционал):**
- Все US из MVP
- US-007, US-012 (История)
- US-013, US-014 (Медитации)
- US-026, US-027 (Профиль)

#### **Phase 2 (Расширенный функционал):**
- US-020, US-021 (Фильтры цитат)
- US-015, US-016, US-017 (Продвинутые медитации)
- US-024, US-025 (Детализация платежей)
- US-030, US-031 (Доступность)

#### **Phase 3 (Продвинутые возможности):**
- US-003, US-004 (Восстановление пароля)
- US-028, US-029 (Расширенные настройки)
- US-032, US-033 (Оффлайн и уведомления)

## 🔧 Технические характеристики

### 🎯 **Функциональные требования**

#### **Производительность:**
- **Время отклика API**: <500ms для основных операций
- **Время загрузки страницы**: <3 секунды
- **Одновременные пользователи**: 100+ concurrent sessions
- **Обработка голоса**: Real-time с задержкой <1 сек

#### **Надежность:**
- **Uptime**: 99.5% SLA
- **Error rate**: <1% для основных функций
- **Data persistence**: 100% гарантия сохранения
- **Backup frequency**: Ежечасно для БД

#### **Безопасность:**
- **Data encryption**: AES-256 для чувствительных данных
- **API authentication**: JWT + session cookies
- **Rate limiting**: 100 req/min per user
- **Input validation**: Joi schemas для всех запросов

### 📊 **Нефункциональные требования**

#### **Масштабируемость:**
- **Horizontal scaling**: Load balancer support
- **Database**: PostgreSQL migration path ready
- **Caching**: Redis integration points
- **CDN**: Static assets optimization

#### **Мониторинг:**
- **Application metrics**: Response times, error rates
- **Business metrics**: User engagement, conversion rates
- **System metrics**: CPU, memory, disk usage
- **AI metrics**: Token usage, response quality

## 🚀 Roadmap развития

### 🎯 **Краткосрочные цели (3-6 месяцев)**
- [ ] Интеграция с Telegram ботом
- [ ] Мобильное приложение (React Native)
- [ ] Расширенная аналитика поведения пользователей
- [ ] Интеграция с внешними API психологической помощи

### 🎯 **Среднесрочные цели (6-12 месяцев)**
- [ ] Мультиязычная поддержка
- [ ] Интеграция с wearable устройствами
- [ ] Групповые сессии и сообщества
- [ ] AI-powered персональные рекомендации

### 🎯 **Долгосрочные цели (1-2 года)**
- [ ] Полноценная экосистема психического здоровья
- [ ] Интеграция с медицинскими учреждениями
- [ ] Исследовательские проекты с университетами
- [ ] Международная экспансия

## 📈 Метрики успеха

### 💡 **Product Metrics**
- **User Acquisition**: 1000+ активных пользователей
- **Retention Rate**: 60% monthly retention
- **Session Duration**: Средняя 25+ минут на сессию
- **Satisfaction Score**: 4.5+ звезд из 5

### 💰 **Business Metrics**
- **Revenue per User**: 500₽+ monthly ARPU
- **Conversion Rate**: 30% free-to-paid conversion
- **LTV**: 3000₽+ lifetime value
- **Payback Period**: <6 месяцев

### 🔧 **Technical Metrics**
- **Performance**: 95% requests <500ms
- **Reliability**: 99.9% uptime
- **Scalability**: 1000+ concurrent users
- **Cost Efficiency**: <10₽ per user per month

## 💻 Основные функции и методы

### 🎣 **Пользовательские хуки (React Hooks)**

#### **useTranscription - Управление распознаванием речи**

```typescript
// src/hooks/useTranscription.ts
interface UseTranscriptionProps {
  onTranscriptionComplete: (text: string, source: 'browser' | 'openai' | 'manual') => void;
  onSpeechStart?: () => void;
  onInterruption?: () => void;
  isTTSActiveRef: React.MutableRefObject<boolean>;
  onError?: (error: string) => void;
}

export const useTranscription = (props: UseTranscriptionProps & { addDebugLog?: (message: string) => void }) => {
  // Состояние транскрибации
  const [transcriptionStatus, setTranscriptionStatus] = useState<string | null>(null);
  const [transcriptionMode, setTranscriptionMode] = useState<'browser' | 'openai'>('browser');

  // Флаги управления STT
  const shouldListenRef = useRef(false);
  const isListeningRef = useRef(false);
  const startInFlightRef = useRef(false);

  // Безопасный запуск распознавания
  const safeStart = useCallback((reason: string) => {
    if (!shouldListenRef.current || isListeningRef.current || startInFlightRef.current) return;

    startInFlightRef.current = true;
    setTimeout(() => {
      try {
        browserSTT.start();
        addDebugLog?.(`[STT] start() OK (${reason})`);
      } catch (e: any) {
        if (e?.name === "InvalidStateError") {
          isListeningRef.current = true;
          addDebugLog?.(`[STT] start() skipped: already started (${reason})`);
        } else {
          addDebugLog?.(`[STT] start() FAIL (${reason}): ${e?.name} ${e?.message || e}`);
        }
      } finally {
        startInFlightRef.current = false;
      }
    }, 150);
  }, [browserSTT, addDebugLog]);

  // Управление TTS паузами
  const pauseRecordingForTTS = useCallback(() => {
    shouldListenRef.current = false;
    ttsGuard.setTTSActive(true, Date.now());

    // Жесткая остановка STT при TTS
    if (transcriptionMode === 'browser') {
      try {
        browserSTT.abort();
        addDebugLog?.("[STT] abort() for TTS");
      } catch (e) {
        addDebugLog?.(`[STT] abort() error: ${e}`);
      }
    }
  }, [ttsGuard, browserSTT, transcriptionMode, addDebugLog]);

  // Возобновление после TTS
  const resumeRecordingAfterTTS = useCallback(() => {
    const resumeDelay = ttsGuard.getResumeDelay();
    addDebugLog?.(`[TTS] Resume called, delay=${resumeDelay}ms`);

    window.setTimeout(() => {
      ttsGuard.setTTSActive(false, Date.now());
      shouldListenRef.current = true;
      safeStart("resume-after-tts");
    }, resumeDelay);
  }, [ttsGuard, safeStart, addDebugLog]);

  return {
    initializeRecognition,
    cleanup,
    transcriptionStatus,
    microphoneAccessGranted,
    microphonePermissionStatus,
    isIOS: deviceProfile.isIOS,
    forceOpenAI: shouldForceOpenAI(deviceProfile),
    transcriptionMode,
    stopRecognition: browserSTT.stop,
    startRecognition: browserSTT.start,
    pauseRecordingForTTS,
    resumeRecordingAfterTTS,
    testMicrophoneAccess
  };
};
```

#### **useTTS - Синтез речи**

```typescript
// src/hooks/useTTS.ts
interface UseTTSProps {
  onPlaybackStatusChange?: (isPlaying: boolean) => void;
}

export const useTTS = ({ onPlaybackStatusChange }: UseTTSProps = {}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const speakerGainRef = useRef<GainNode | null>(null);
  const audioQueueRef = useRef<ArrayBuffer[]>([]);
  const currentSpeechSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Синхронизация состояния
  const updatePlayingState = (playing: boolean) => {
    const wasPlaying = isPlaying;
    setIsPlaying(playing);

    const newActiveState = playing || isSynthesizing;
    const oldActiveState = wasPlaying || isSynthesizing;
    if (newActiveState !== oldActiveState) {
      onPlaybackStatusChange?.(newActiveState);
    }
  };

  // Основная функция синтеза речи
  const speak = useCallback(async (text: string): Promise<void> => {
    if (!text?.trim()) return;

    try {
      setIsSynthesizing(true);

      const response = await openaiTTS.generateSpeech(text, {
        voice: 'alloy',
        speed: 1.0,
        response_format: 'mp3'
      });

      const audioBuffer = await response.arrayBuffer();
      audioQueueRef.current.push(audioBuffer);

      // Автоматическое воспроизведение
      if (!isPlaying) {
        await playNextInQueue();
      }
    } catch (error) {
      console.error('[TTS] Synthesis failed:', error);
      setIsSynthesizing(false);
      throw error;
    }
  }, [isPlaying]);

  // Воспроизведение аудио
  const playNextInQueue = useCallback(async (): Promise<void> => {
    if (audioQueueRef.current.length === 0 || !audioContextRef.current) {
      updatePlayingState(false);
      return;
    }

    try {
      const audioData = audioQueueRef.current.shift()!;
      const audioBuffer = await audioContextRef.current.decodeAudioData(audioData);

      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(speakerGainRef.current!);

      source.onended = () => {
        currentSpeechSourceRef.current = null;
        playNextInQueue(); // Продолжить очередь
      };

      currentSpeechSourceRef.current = source;
      source.start();
      updatePlayingState(true);
    } catch (error) {
      console.error('[TTS] Playback failed:', error);
      updatePlayingState(false);
    }
  }, []);

  // Остановка воспроизведения
  const stop = useCallback(() => {
    if (currentSpeechSourceRef.current) {
      try {
        currentSpeechSourceRef.current.stop();
      } catch (e) {
        // Ignore errors if already stopped
      }
      currentSpeechSourceRef.current = null;
    }

    audioQueueRef.current = [];
    updatePlayingState(false);
    setIsSynthesizing(false);
  }, []);

  return {
    speak,
    stop,
    isPlaying,
    isSynthesizing
  };
};
```

#### **useLLM - Работа с ИИ-психологом**

```typescript
// src/hooks/useLLM.ts
interface UseLLMProps {
  userId?: string;
  callId?: string | null;
  onResponseGenerated?: (text: string) => Promise<void>;
  onError?: (error: string) => void;
}

export const useLLM = ({ userId, callId, onResponseGenerated, onError }: UseLLMProps) => {
  const conversationRef = useRef<ChatMessage[]>([]);
  const memoryRef = useRef<string>("");
  const userProfileRef = useRef<UserProfile | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Загрузка профиля пользователя
  const loadUserProfile = useCallback(async () => {
    if (!userId) return;

    try {
      const profile = await userProfileApi.getUserProfile(userId);
      userProfileRef.current = profile;

      const existingMemory = await memoryApi.getMemory(userId, "voice");
      const profileMemory = buildProfileMemory(profile);

      memoryRef.current = existingMemory
        ? `${profileMemory}\n\nИстория предыдущих разговоров:\n${existingMemory}`
        : profileMemory;
    } catch (error) {
      memoryRef.current = "";
    }
  }, [userId]);

  // Обработка пользовательского сообщения
  const processUserMessage = useCallback(async (userMessage: string): Promise<void> => {
    if (!userMessage?.trim()) return;

    try {
      setIsProcessing(true);

      // Добавление в историю
      addToConversation('user', userMessage);

      // Создание промпта с контекстом
      const systemPrompt = buildSystemPrompt(memoryRef.current);
      const messages = [
        { role: 'system', content: systemPrompt },
        ...conversationRef.current.slice(-10) // Последние 10 сообщений
      ];

      // Запрос к OpenAI
      const aiResponse = await openaiService.createChatCompletion({
        model: 'gpt-4o',
        messages,
        max_tokens: 1000,
        temperature: 0.7
      });

      const responseText = aiResponse.choices[0]?.message?.content || '';

      // Добавление ответа в историю
      addToConversation('assistant', responseText);

      // Обновление памяти
      await updateConversationMemory(userMessage, responseText);

      // Вызов колбэка
      await onResponseGenerated?.(responseText);

    } catch (error) {
      console.error('[LLM] Processing failed:', error);
      onError?.('Ошибка обработки сообщения');
    } finally {
      setIsProcessing(false);
    }
  }, [onResponseGenerated, onError]);

  // Добавление сообщения в историю
  const addToConversation = useCallback((role: 'user' | 'assistant', content: string) => {
    conversationRef.current.push({
      role,
      content,
      timestamp: Date.now()
    });
  }, []);

  return {
    processUserMessage,
    loadUserProfile,
    updateUserProfile,
    updateConversationMemory,
    addToConversation,
    isProcessing
  };
};
```

### 🔌 **API Сервисы**

#### **Основной API клиент**

```typescript
// src/services/api.ts
const API_BASE = '/api';

function buildApiUrl(endpoint: string): string {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `/api${normalizedEndpoint}`;
}

async function apiCall(endpoint: string, options: RequestInit = {}): Promise<any> {
  const url = buildApiUrl(endpoint);
  const config: RequestInit = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    credentials: 'include',
    ...options,
  };

  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  const response = await fetch(url, config);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP ${response.status}`);
  }

  return response.json();
}

// Сервис чата
export const chatApi = {
  async createSession(userId: string, title?: string) {
    return apiCall('/chat/sessions', {
      method: 'POST',
      body: { userId, title }
    });
  },

  async sendMessage(sessionId: string, userId: string, content: string) {
    return apiCall('/chat/messages', {
      method: 'POST',
      body: { sessionId, userId, content, role: 'user' }
    });
  },

  async getMessages(sessionId: string) {
    return apiCall(`/chat/sessions/${sessionId}/messages`);
  }
};

// Сервис кошелька
export const walletApi = {
  async getWallet(userId: string) {
    return apiCall(`/wallet?userId=${encodeURIComponent(userId)}`);
  },

  async topUp(userId: string, amount: number, meta?: any) {
    return apiCall('/wallet/topup', {
      method: 'POST',
      body: { userId, amount, meta }
    });
  },

  async debit(userId: string, amount: number, reason: string, idempotencyKey: string) {
    return apiCall('/wallet/debit', {
      method: 'POST',
      body: { userId, amount, reason, idempotencyKey }
    });
  }
};
```

#### **OpenAI интеграция (Backend-Only Security)**

##### **🚨 КРИТИЧЕСКАЯ ЗАПРЕТА НА FRONTEND OPENAI:**

**❌ ЗАПРЕЩЕННАЯ архитектура (НЕ ИСПОЛЬЗОВАТЬ!):**
```typescript
// КАТАСТРОФИЧЕСКАЯ УЯЗВИМОСТЬ - ЗАПРЕЩЕНО!
import OpenAI from 'openai';
const openai = new OpenAI({
  apiKey: import.meta.env.VITE_OPENAI_API_KEY, // КЛЮЧ В БРАУЗЕРЕ!
  dangerouslyAllowBrowser: true // УГРОЗА БЮДЖЕТУ!
});
```

**Реальные риски запрещенной архитектуры:**
- 🔓 **Утечка API ключа** через DevTools или network logs
- 💰 **Неограниченное использование** - кто угодно может делать запросы
- 📈 **Взрывной рост расходов** - OpenAI bill в тысячи долларов за дни
- 🚫 **Блокировка аккаунта** OpenAI за abuse
- ⚖️ **Юридические риски** - нарушение terms of service

---

##### **✅ ЕДИНСТВЕННО РАЗРЕШЕННАЯ: Backend-Only BFF архитектура**

**Frontend - "тонкий клиент":**
```typescript
// apps/web/src/services/api.ts - ТОЛЬКО backend вызовы
export const aiService = {
  // Чат через backend API
  async sendMessage(sessionId: string, message: string, userId: string) {
    return apiCall('/api/chat/messages', {
      method: 'POST',
      body: { sessionId, message, userId, role: 'user' }
    });
  },

  // Транскрибация через backend
  async transcribeAudio(audioBlob: Blob) {
    const formData = new FormData();
    formData.append('file', audioBlob);

    return apiCall('/api/audio/transcriptions', {
      method: 'POST',
      body: formData
    });
  },

  // Синтез речи через backend
  async generateSpeech(text: string, voice = 'alloy') {
    return apiCall('/api/audio/speech', {
      method: 'POST',
      body: { text, voice, speed: 1.0 }
    });
  }
};
```

**Backend - защищенный AI слой (Шаг 2 - ЗАВЕРШЕН):**
```typescript
// server/services/openaiClient.js - ЕДИНСТВЕННЫЙ OpenAI клиент в проекте
import OpenAI from 'openai';

class OpenAIService {
  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY, // 🔐 ТОЛЬКО НА СЕРВЕРЕ
      maxRetries: 3,
      timeout: 30000
    });
  }

  // Контролируемый чат с полным контекстом
  async createChatCompletion(messages, options = {}) {
    const params = {
      model: process.env.OPENAI_CHAT_MODEL || 'gpt-4o',
      messages,
      max_tokens: 1000,
      temperature: 0.7,
      ...options
    };

    const response = await this.client.chat.completions.create(params);
    return response.choices[0]?.message?.content || '';
  }

  // Контролируемая транскрибация с валидацией
  async createTranscription(audioBuffer, options = {}) {
    // Строгая валидация размера файла
    if (audioBuffer.length > 25 * 1024 * 1024) { // 25MB
      throw new Error('Audio file too large (max 25MB)');
    }

    const params = {
      file: audioBuffer,
      model: process.env.OPENAI_STT_MODEL || 'whisper-1',
      language: 'ru',
      response_format: 'json',
      ...options
    };

    return this.client.audio.transcriptions.create(params);
  }

  // Контролируемый TTS с лимитами
  async createSpeech(text, options = {}) {
    // Валидация текста
    if (!text || text.length > 4000) {
      throw new Error('Text too long (max 4000 characters)');
    }

    const params = {
      model: process.env.OPENAI_TTS_MODEL || 'tts-1',
      input: text,
      voice: options.voice || 'alloy',
      response_format: 'mp3',
      speed: options.speed || 1.0
    };

    return this.client.audio.speech.create(params);
  }

  // Список доступных моделей
  async listModels() {
    const models = await this.client.models.list();
    return models.data
      .filter(model => model.id.includes('gpt') || model.id.includes('whisper') || model.id.includes('tts'))
      .map(model => ({ id: model.id, owned_by: model.owned_by }));
  }
}

// Singleton - единственный экземпляр в приложении
export const openaiService = new OpenAIService();

// Системный промпт для психолога Марка (перемещен с фронта на backend)
export const PSYCHOLOGIST_SYSTEM_PROMPT = `Ты - Марк, профессиональный психолог с 15-летним опытом работы.
Твоя специализация - когнитивно-поведенческая терапия и методы Михаила Лабковского.

ОСНОВНЫЕ ПРИНЦИПЫ:
1. Эмпатия и поддержка - всегда на стороне клиента
2. Конкретные вопросы вместо общих советов
3. Фокус на чувствах и мыслях здесь и сейчас
4. Избегай диагностики - ты не ставишь диагнозы
5. Предлагай инструменты самопомощи

СТИЛЬ ОБЩЕНИЯ:
- Теплый и заботливый тон
- Используй имя собеседника
- Задавай уточняющие вопросы
- Предлагай практические упражнения
- Подводи к самостоятельным выводам

НАЧНИ С ПРИВЕТСТВИЯ И ПРЕДЛОЖИ РАССКАЗАТЬ, ЧТО БЕСПОКОИТ.`;
```

##### **🛡️ Архитектурные гарантии безопасности:**

**🔒 Защита API ключей:**
- Ключи только на сервере в environment variables
- Frontend получает только session tokens
- Zero exposure в браузере

**💰 Контроль бюджета:**
- Все AI запросы логируются
- Rate limiting на уровне API
- Usage tracking и alerting
- Cost optimization через caching

**🚦 Rate Limiting & Abuse Protection:**
- Per-user rate limits
- Request validation и sanitization
- Abuse detection и blocking
- Graduated rate limit tiers

**📊 Полный мониторинг:**
- AI usage metrics и costs
- Performance monitoring
- Error tracking и alerting
- Audit logs для compliance

**🛡️ Enterprise-grade Security:**
- API keys rotated regularly
- Encrypted communication
- GDPR compliance
- SOC 2 compliance ready

## 🔧 Реализация AI API ручек (Шаг 2.3)

### **2.3.1. Чат: POST /api/chat/messages**

#### **Реализация обработчика:**
```typescript
// server/app.js - Чат с ИИ через backend
app.post('/api/chat/messages', async (req, res) => {
  try {
    const { sessionId, userId, content, role } = req.body;

    // Валидация входных данных
    if (!sessionId || !userId || !content || role !== 'user') {
      return res.status(400).json({
        error: 'Missing required fields: sessionId, userId, content, role=user'
      });
    }

    if (content.length > 2000) {
      return res.status(400).json({
        error: 'Message too long (max 2000 characters)'
      });
    }

    // Сохраняем пользовательское сообщение
    const userMessageId = await chatService.addMessage(sessionId, userId, content, 'user');

    // Получаем контекст для ИИ
    const userProfile = await userProfileService.getUserProfile(userId);
    const recentMessages = await chatService.getSessionMessages(sessionId, 10);
    const memory = await memoryService.getMemory(userId, 'voice');

    // Строим промпт для ИИ
    const systemPrompt = buildPsychologistPrompt(userProfile, memory);
    const messages = [
      { role: 'system', content: systemPrompt },
      ...recentMessages.slice(-9).map(msg => ({
        role: msg.role,
        content: msg.content
      }))
    ];

    // Вызываем OpenAI
    const aiResponse = await openaiService.createChatCompletion(messages);

    // Сохраняем ответ ИИ
    const aiMessageId = await chatService.addMessage(sessionId, userId, aiResponse, 'assistant');

    // Обновляем статистику
    await userStatsService.incrementChatMessages(userId);

    res.json({
      messageId: aiMessageId,
      sessionId,
      content: aiResponse,
      role: 'assistant',
      timestamp: Date.now()
    });

  } catch (error) {
    console.error('Chat API error:', error);
    res.status(500).json({
      error: 'Failed to process chat message',
      code: 'CHAT_PROCESSING_ERROR'
    });
  }
});
```

#### **Rate limiting для чата:**
```typescript
const chatRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 messages per minute
  message: {
    error: 'Too many messages. Please wait.',
    code: 'RATE_LIMIT_EXCEEDED'
  }
});

app.post('/api/chat/messages', chatRateLimit, chatHandler);
```

### **2.3.2. STT: POST /api/audio/transcriptions**

#### **Реализация с multer:**
```typescript
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/mp4', 'audio/webm'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

app.post('/api/audio/transcriptions', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    const transcription = await openaiService.createTranscription(
      new File([req.file.buffer], req.file.originalname, { type: req.file.mimetype })
    );

    res.json({
      text: transcription.text,
      language: transcription.language || 'ru'
    });

  } catch (error) {
    console.error('Transcription error:', error);
    res.status(500).json({ error: 'Failed to transcribe audio' });
  }
});
```

### **2.3.3. TTS: POST /api/audio/speech**

```typescript
app.post('/api/audio/speech', async (req, res) => {
  try {
    const { text, voice = 'alloy', speed = 1.0 } = req.body;

    if (!text || text.length > 4000) {
      return res.status(400).json({ error: 'Invalid text' });
    }

    const audioBuffer = await openaiService.createSpeech(text, { voice, speed });

    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': audioBuffer.length
    });

    res.send(Buffer.from(await audioBuffer.arrayBuffer()));

  } catch (error) {
    console.error('TTS error:', error);
    res.status(500).json({ error: 'Failed to generate speech' });
  }
});
```

## 🎨 Обновление фронта (Шаг 2.4)

### **useLLM - переход на API:**
```typescript
export const useLLM = ({ callId, userId, onResponseGenerated }) => {
  const processUserMessage = useCallback(async (userMessage: string) => {
    try {
      setIsProcessing(true);
      addToConversation('user', userMessage);

      // Отправка на backend через API
      const response = await chatApi.sendMessage(callId, userMessage, userId);
      addToConversation('assistant', response.content);

      await onResponseGenerated?.(response.content);
    } catch (error) {
      onError?.('Ошибка обработки сообщения');
    } finally {
      setIsProcessing(false);
    }
  }, [callId, userId, onResponseGenerated]);

  return { processUserMessage, isProcessing };
};
```

### **useTTS - переход на API:**
```typescript
export const useTTS = () => {
  const speak = useCallback(async (text: string) => {
    try {
      setIsSynthesizing(true);

      // Запрос к backend API
      const response = await audioApi.generateSpeech(text, 'alloy');
      const audioUrl = URL.createObjectURL(response);
      const audio = new Audio(audioUrl);

      await audio.play();
      updatePlayingState(true);

      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        updatePlayingState(false);
      };

    } catch (error) {
      console.error('[TTS] Failed:', error);
      updatePlayingState(false);
    } finally {
      setIsSynthesizing(false);
    }
  }, []);

  return { speak, stop, isPlaying, isSynthesizing };
};
```

## 🛡️ Защита AI ручек (Шаг 2.5)

### **Rate Limiting:**
```typescript
const chatRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 messages per minute
  message: { error: 'Too many messages', code: 'RATE_LIMIT_EXCEEDED' }
});

app.post('/api/chat/messages', chatRateLimit, chatHandler);
app.post('/api/audio/transcriptions', rateLimit({ windowMs: 60000, max: 5 }), sttHandler);
app.post('/api/audio/speech', rateLimit({ windowMs: 60000, max: 10 }), ttsHandler);
```

### **Валидация:**
```typescript
const chatSchema = Joi.object({
  sessionId: Joi.string().required(),
  userId: Joi.string().required(),
  content: Joi.string().max(2000).required(),
  role: Joi.string().valid('user').required()
});

const ttsSchema = Joi.object({
  text: Joi.string().max(4000).required(),
  voice: Joi.string().valid('alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'),
  speed: Joi.number().min(0.25).max(4.0)
});
```

## ✅ Контрольные проверки (Шаг 2.6)

### **Чат проверка:**
- Создать сессию → отправить сообщение → получить ответ от ИИ
- Проверить в БД: 2 сообщения (user + assistant)

### **STT проверка:**
- Отправить аудио → получить текст
- Нет запросов к api.openai.com в Network

### **TTS проверка:**
- Отправить текст → получить MP3 → воспроизвести

---

## 🎉 **Шаг 2 завершен: Backend-Only AI!**

### ✅ **Результат:**
- ❌ OpenAI клиент в браузере **УДАЛЕН**
- ✅ Все AI через backend API
- 🔐 API ключи **ТОЛЬКО** на сервере
- 🛡️ Rate limiting и валидация
- 📊 Полный аудит использования

**OpenAI теперь полностью защищен!** 🚀🔒✨

// Промпт для ИИ-психолога
export function buildPsychologistPrompt(userProfile?: any): string {
  return `Ты - Марк, профессиональный психолог с 15-летним опытом работы.
Твоя специализация - когнитивно-поведенческая терапия и методы Михаила Лабковского.

ОСНОВНЫЕ ПРИНЦИПЫ:
1. Эмпатия и поддержка - всегда на стороне клиента
2. Конкретные вопросы вместо общих советов
3. Фокус на чувствах и мыслях здесь и сейчас
4. Избегай диагностики - ты не ставишь диагнозы
5. Предлагай инструменты самопомощи

СТИЛЬ ОБЩЕНИЯ:
- Теплый и заботливый тон
- Используй имя собеседника
- Задавай уточняющие вопросы
- Предлагай практические упражнения
- Подводи к самостоятельным выводам

${userProfile ? `ИНФОРМАЦИЯ О КЛИЕНТЕ:
${userProfile.personalityTraits ? `Черты характера: ${userProfile.personalityTraits}` : ''}
${userProfile.communicationStyle ? `Стиль общения: ${userProfile.communicationStyle}` : ''}
${userProfile.currentConcerns ? `Текущие проблемы: ${userProfile.currentConcerns}` : ''}
${userProfile.emotionalState ? `Эмоциональное состояние: ${userProfile.emotionalState}` : ''}` : ''}

НАЧНИ С ПРИВЕТСТВИЯ И ПРЕДЛОЖИ РАССКАЗАТЬ, ЧТО БЕСПОКОИТ.`;
}
```

### ⚙️ **Backend бизнес-логика**

#### **Сервис пользователей**

```typescript
// server/database.js - User Service
const userService = {
  async createUser(email, name, passwordHash = null) {
    const userId = createId();

    await db.insert(users).values({
      id: userId,
      name,
      email,
      passwordHash,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return userId;
  },

  async getUserByEmail(email) {
    const result = await db.select().from(users).where(eq(users.email, email));
    return result[0] || null;
  },

  async getUserById(userId) {
    const result = await db.select().from(users).where(eq(users.id, userId));
    return result[0] || null;
  },

  async updateUser(userId, updates) {
    await db.update(users)
      .set({
        ...updates,
        updatedAt: new Date()
      })
      .where(eq(users.id, userId));

    return this.getUserById(userId);
  }
};
```

#### **Сервис кошелька**

```typescript
// server/database.js - Wallet Service
const walletService = {
  async getOrCreateWallet(userId) {
    let wallet = await this.getWallet(userId);

    if (!wallet) {
      await db.insert(wallets).values({
        id: createId(),
        userId,
        balance: 0,
        createdAt: new Date(),
        updatedAt: new Date()
      });

      wallet = await this.getWallet(userId);
    }

    return wallet;
  },

  async getWallet(userId) {
    const result = await db.select().from(wallets).where(eq(wallets.userId, userId));
    return result[0] || null;
  },

  async addTransaction(walletId, type, amount, description = '', idempotencyKey = null) {
    const transactionId = createId();

    await db.insert(walletTransactions).values({
      id: transactionId,
      walletId,
      type, // 'credit' | 'debit'
      amount,
      description,
      idempotencyKey,
      createdAt: new Date()
    });

    return transactionId;
  },

  async credit(userId, amount, description = '', idempotencyKey = null) {
    const wallet = await this.getOrCreateWallet(userId);

    await db.update(wallets)
      .set({
        balance: wallet.balance + amount,
        updatedAt: new Date()
      })
      .where(eq(wallets.id, wallet.id));

    await this.addTransaction(wallet.id, 'credit', amount, description, idempotencyKey);

    return this.getWallet(userId);
  },

  async debit(userId, amount, reason, idempotencyKey) {
    const wallet = await this.getWallet(userId);

    if (!wallet || wallet.balance < amount) {
      throw new Error('Недостаточно средств на балансе');
    }

    await db.update(wallets)
      .set({
        balance: wallet.balance - amount,
        updatedAt: new Date()
      })
      .where(eq(wallets.id, wallet.id));

    await this.addTransaction(wallet.id, 'debit', amount, reason, idempotencyKey);

    return this.getWallet(userId);
  }
};
```

#### **Сервис чата**

```typescript
// server/database.js - Chat Service
const chatService = {
  async createChatSession(userId, title = null) {
    const sessionId = createId();

    await db.insert(chatSessions).values({
      id: sessionId,
      userId,
      title,
      startedAt: new Date(),
      createdAt: new Date()
    });

    return sessionId;
  },

  async addMessage(sessionId, userId, content, role = 'user') {
    const messageId = createId();

    await db.insert(chatMessages).values({
      id: messageId,
      sessionId,
      userId,
      content,
      role,
      timestamp: Date.now()
    });

    // Обновляем счетчик сообщений в сессии
    await db.update(chatSessions)
      .set({
        messageCount: sql`${chatSessions.messageCount} + 1`
      })
      .where(eq(chatSessions.id, sessionId));

    return messageId;
  },

  async getSessionMessages(sessionId, limit = 50) {
    return db.select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
      .orderBy(desc(chatMessages.timestamp))
      .limit(limit);
  },

  async getUserSessions(userId, limit = 20) {
    return db.select()
      .from(chatSessions)
      .where(eq(chatSessions.userId, userId))
      .orderBy(desc(chatSessions.startedAt))
      .limit(limit);
  },

  async endSession(sessionId) {
    await db.update(chatSessions)
      .set({
        endedAt: new Date()
      })
      .where(eq(chatSessions.id, sessionId));
  }
};
```

### 🎵 **Обработка аудио**

#### **Сервис аудио звонков**

```typescript
// server/database.js - Audio Call Service
const audioCallService = {
  async createAudioCall(userId) {
    const callId = `call_${createId()}`;

    await db.insert(audioCalls).values({
      id: callId,
      userId,
      startedAt: new Date(),
      createdAt: new Date(),
      duration: 0,
      status: 'active'
    });

    return callId;
  },

  async endAudioCall(callId, duration) {
    const call = await this.getAudioCallById(callId);
    if (!call) return null;

    await db.update(audioCalls)
      .set({
        endedAt: new Date(),
        duration,
        status: 'completed'
      })
      .where(eq(audioCalls.id, callId));

    return this.getAudioCallById(callId);
  },

  async getAudioCallById(callId) {
    const result = await db.select().from(audioCalls).where(eq(audioCalls.id, callId));
    return result[0] || null;
  },

  async getUserAudioCalls(userId, limit = 10) {
    return db.select()
      .from(audioCalls)
      .where(eq(audioCalls.userId, userId))
      .orderBy(desc(audioCalls.startedAt))
      .limit(limit);
  }
};
```

#### **Сервис транскрибации**

```typescript
// server/app.js - Audio Transcription
app.post('/api/audio/transcriptions', upload.single('file'), async (req, res) => {
  try {
    const { file } = req;
    if (!file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    // Проверка размера файла (макс 25MB для Whisper)
    if (file.size > 25 * 1024 * 1024) {
      return res.status(400).json({ error: 'File too large (max 25MB)' });
    }

    // Поддерживаемые форматы
    const allowedTypes = ['audio/wav', 'audio/mp3', 'audio/mpeg', 'audio/mp4', 'audio/webm'];
    if (!allowedTypes.includes(file.mimetype)) {
      return res.status(400).json({ error: 'Unsupported audio format' });
    }

    // Создание readable stream из буфера
    const audioStream = Readable.from(file.buffer);

    // Транскрибация через OpenAI
    const transcription = await openai.audio.transcriptions.create({
      file: audioStream,
      model: 'whisper-1',
      language: 'ru', // Основной язык - русский
      response_format: 'json',
      temperature: 0 // Детерминированные результаты
    });

    res.json({
      text: transcription.text,
      language: transcription.language || 'ru',
      duration: null // Whisper не возвращает длительность
    });

  } catch (error) {
    console.error('Transcription error:', error);
    res.status(500).json({
      error: 'Failed to transcribe audio',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});
```

### 💰 **Интеграция платежей (YooKassa) - Идемпотентность как контракт**

#### **Принцип идемпотентности:**
```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  YooKassa   │───▶│  Webhook    │───▶│  Database   │
│   Payment   │    │  Handler    │    │  Transaction│
└─────────────┘    └─────────────┘    └─────────────┘
       │                   │                   │
       │                   │                   │
   Уникальный         Генерация          Уникальный
   payment_id       idempotency_key    индекс БД
```

#### **Создание платежа с идемпотентностью**

```typescript
// server/app.js - Payment Creation with Idempotency
app.post('/api/payments/create', async (req, res) => {
  try {
    const { amount, currency = 'RUB', description, userId, plan } = req.body;

    // Валидация входных данных
    if (!amount || !userId || !plan) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Генерация idempotency key для предотвращения дублирования
    const idempotencyKey = `payment_${userId}_${plan}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Создание платежа в YooKassa
    const payment = await yookassaClient.createPayment({
      amount: {
        value: amount.toString(),
        currency
      },
      description,
      capture: true,
      confirmation: {
        type: 'redirect',
        return_url: `${process.env.FRONTEND_URL}/wallet?success=true`
      },
      metadata: {
        userId,
        plan,
        idempotencyKey, // Сохраняем для вебхука
        createdAt: new Date().toISOString()
      }
    });

    // Сохраняем информацию о созданном платеже (pending)
    await paymentService.savePendingPayment({
      yookassaPaymentId: payment.id,
      userId,
      amount: parseFloat(amount),
      plan,
      idempotencyKey,
      status: 'pending'
    });

    res.json({
      paymentId: payment.id,
      paymentUrl: payment.confirmation.confirmation_url,
      status: payment.status,
      amount: payment.amount
    });

  } catch (error) {
    console.error('Payment creation error:', error);
    res.status(500).json({ error: 'Failed to create payment' });
  }
});
```

#### **Обработка вебхуков с гарантированной идемпотентностью**

```typescript
// server/app.js - Idempotent Webhook Handler (At-Least-Once Safe)
app.post('/api/payments/webhook', async (req, res) => {
  try {
    const event = req.body;
    const eventId = event.id || `webhook_${Date.now()}`;

    // Верификация подписи YooKassa
    const isValidSignature = yookassaClient.verifyWebhookSignature(
      req.headers,
      JSON.stringify(event)
    );

    if (!isValidSignature) {
      console.warn(`Invalid webhook signature for event ${eventId}`);
      return res.status(400).json({ error: 'Invalid signature' });
    }

    // Идемпотентная обработка: проверяем, не обрабатывали ли уже это событие
    const processedEvent = await paymentService.getProcessedEvent(eventId);
    if (processedEvent) {
      console.log(`Event ${eventId} already processed, skipping`);
      return res.json({ received: true, duplicate: true });
    }

    // Обработка события платежа
    if (event.event === 'payment.succeeded') {
      const { payment } = event.object;
      const { userId, plan, idempotencyKey } = payment.metadata;

      console.log(`Processing payment success: ${payment.id}, user: ${userId}`);

      // 🔒 КРИТИЧЕСКИ ВАЖНО: Используем транзакцию БД для атомарности
      await db.transaction(async (tx) => {
        // 1. Проверяем, не обрабатывали ли уже этот платеж (по idempotency_key)
        const existingTransaction = await tx.select()
          .from(walletTransactions)
          .where(eq(walletTransactions.idempotencyKey, idempotencyKey))
          .limit(1);

        if (existingTransaction.length > 0) {
          console.log(`Payment ${payment.id} already processed (idempotency_key: ${idempotencyKey})`);
          return; // Тихо выходим, транзакция успешна
        }

        // 2. Зачисляем средства на кошелек
        await walletService.credit(userId, payment.amount.value, `Пополнение: ${plan}`, idempotencyKey, tx);

        // 3. Обновляем статус платежа
        await paymentService.updatePaymentStatus(payment.id, 'completed', tx);

        // 4. Отмечаем событие как обработанное
        await paymentService.markEventProcessed(eventId, tx);

        console.log(`Payment ${payment.id} processed successfully for user ${userId}`);
      });

    } else if (event.event === 'payment.failed') {
      const { payment } = event.object;

      // Отмечаем платеж как failed
      await paymentService.updatePaymentStatus(payment.id, 'failed');

      console.log(`Payment ${payment.id} failed`);
    }

    res.json({ received: true });

  } catch (error) {
    console.error('Webhook processing error:', error);

    // Для вебхуков возвращаем 500, чтобы YooKassa повторила отправку
    // (at-least-once delivery гарантирует, что платеж будет обработан)
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});
```

#### **Сервис платежей с идемпотентностью**

```typescript
// server/services/paymentService.js
class PaymentService {
  // Сохранение pending платежа
  async savePendingPayment(paymentData) {
    return db.insert(pendingPayments).values({
      id: createId(),
      yookassaPaymentId: paymentData.yookassaPaymentId,
      userId: paymentData.userId,
      amount: paymentData.amount,
      plan: paymentData.plan,
      idempotencyKey: paymentData.idempotencyKey,
      status: 'pending',
      createdAt: new Date()
    });
  }

  // Проверка обработанного события
  async getProcessedEvent(eventId) {
    const result = await db.select()
      .from(processedWebhookEvents)
      .where(eq(processedWebhookEvents.eventId, eventId))
      .limit(1);

    return result[0] || null;
  }

  // Отметка события как обработанного
  async markEventProcessed(eventId, tx = db) {
    return tx.insert(processedWebhookEvents).values({
      id: createId(),
      eventId,
      processedAt: new Date()
    });
  }

  // Обновление статуса платежа
  async updatePaymentStatus(yookassaPaymentId, status, tx = db) {
    return tx.update(pendingPayments)
      .set({
        status,
        updatedAt: new Date()
      })
      .where(eq(pendingPayments.yookassaPaymentId, yookassaPaymentId));
  }
}

export const paymentService = new PaymentService();
```

#### **Схема БД с идемпотентностью**

```sql
-- Таблица для отслеживания обработанных вебхук событий
CREATE TABLE processed_webhook_events (
  id TEXT PRIMARY KEY,
  event_id TEXT UNIQUE NOT NULL,  -- Уникальный ID события от YooKassa
  processed_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- Таблица для pending платежей
CREATE TABLE pending_payments (
  id TEXT PRIMARY KEY,
  yookassa_payment_id TEXT UNIQUE NOT NULL,
  user_id TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  plan TEXT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,  -- Уникальный ключ операции
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Уникальный индекс на idempotency_key в транзакциях кошелька
CREATE UNIQUE INDEX idx_wallet_transactions_idempotency
ON wallet_transactions(idempotency_key);
```

#### **Безопасность идемпотентности:**
- **🔒 Уникальный индекс БД** предотвращает дублирование транзакций
- **🔄 At-least-once delivery** гарантирует обработку платежей даже при сбоях
- **⚡ Атомарные транзакции** обеспечивают консистентность данных
- **📝 Логирование** всех операций для аудита

### 📊 **API эндпоинты**

#### **Полная структура API**

```typescript
// server/app.js - API Routes Overview

// АУТЕНТИФИКАЦИЯ
POST   /api/auth/register          // Регистрация
POST   /api/auth/login             // Вход
POST   /api/auth/logout            // Выход
GET    /api/auth/session           // Текущая сессия
GET    /api/auth/sessions          // Все сессии пользователя

// ПОЛЬЗОВАТЕЛИ
POST   /api/users                  // Создание пользователя
GET    /api/users/by-email         // Поиск по email
GET    /api/users/:userId          // Получение пользователя
PUT    /api/users/:userId          // Обновление пользователя

// ЧАТ
POST   /api/chat/sessions          // Создание сессии чата
PUT    /api/chat/sessions/:id/end  // Завершение сессии
POST   /api/chat/messages          // Отправка сообщения
GET    /api/chat/sessions/:id/messages // Получение сообщений
GET    /api/users/:userId/chat-sessions // Сессии пользователя

// ГОЛОСОВЫЕ ЗВОНКИ
POST   /api/audio-calls            // Создание звонка
PUT    /api/audio-calls/:id/end    // Завершение звонка
GET    /api/users/:userId/audio-calls // Звонки пользователя

// АУДИО СЕРВИСЫ
POST   /api/audio/transcriptions   // Распознавание речи
POST   /api/audio/speech           // Синтез речи

// МЕДИТАЦИИ
POST   /api/meditations            // Запись медитации
GET    /api/users/:userId/meditations // Медитации пользователя
GET    /api/users/:userId/meditations/stats // Статистика

// ЦИТАТЫ
GET    /api/quotes                 // Получение цитат
POST   /api/quotes/:id/view        // Просмотр цитаты
POST   /api/quotes/:id/toggle-like // Лайк цитаты
GET    /api/users/:userId/quotes/liked // Понравившиеся цитаты

// КОШЕЛЕК И ПЛАТЕЖИ
GET    /api/wallet                 // Баланс кошелька
POST   /api/wallet/topup            // Пополнение
POST   /api/wallet/debit            // Списание
POST   /api/payments/create         // Создание платежа
POST   /api/payments/webhook        // Вебхук YooKassa

// ПРОФИЛЬ ПОЛЬЗОВАТЕЛЯ
GET    /api/user-profiles/:userId   // Получение профиля
PUT    /api/user-profiles/:userId   // Обновление профиля
POST   /api/user-profiles/:userId/increment-session // +1 сессия
PUT    /api/user-profiles/:userId/emotional-state // Эмоциональное состояние

// ПАМЯТЬ И ИСТОРИЯ
GET    /api/memory/:userId/:type    // Получение памяти
POST   /api/memory/:userId/:type/append // Добавление в память
DELETE /api/memory/:userId/:type    // Очистка памяти

// СТАТИСТИКА
GET    /api/users/:userId/stats     // Статистика пользователя

// ДОСТУП
GET    /api/users/:userId/audio-access     // Проверка доступа к аудио
GET    /api/users/:userId/meditation-access // Проверка доступа к медитациям

// СЕРВИСНЫЕ
GET    /health                     // Health check
GET    /api/models                 // Доступные модели OpenAI
POST   /api/test-transcription      // Тест транскрибации
```

---

## 🚫 Запрет скрытых зависимостей

### ⚠️ **Фронт не знает про внешние провайдеры**

#### **Запрещено в src/:**
```typescript
// ❌ ЗАПРЕЩЕНО: Прямые вызовы OpenAI
import OpenAI from 'openai';
const client = new OpenAI({ apiKey: '...' });

// ❌ ЗАПРЕЩЕНО: Прямые вызовы YooKassa
import YooKassa from 'yookassa';
const client = new YooKassa({ shopId: '...', secretKey: '...' });

// ❌ ЗАПРЕЩЕНО: Прямые обращения к БД
import { db } from '../server/database';
const users = await db.select().from(usersTable);
```

#### **Разрешено только через API:**
```typescript
// ✅ ПРАВИЛЬНО: Все через backend API
import { chatApi, audioApi } from '../services/api';

// Фронт знает только о HTTP вызовах
const response = await chatApi.sendMessage(sessionId, message, userId);
const transcription = await audioApi.transcribeAudio(audioBlob);
```

#### **@deprecated пометка для legacy кода:**
```typescript
// src/services/openai.ts (если существует)
/**
 * @deprecated НЕ ИСПОЛЬЗОВАТЬ!
 * Все AI вызовы должны идти через backend API.
 * Этот файл будет удален после полного переноса.
 */
export const legacyOpenAIService = {
  // ...
};
```

### ✅ **Контрольный чек-лист готовности**

#### **Шаг 1.1 - Структура папок:**
- [ ] Папка `shared/contracts/` создана
- [ ] Файл `shared/contracts/index.ts` содержит базовые Entity и DTO
- [ ] Shared не импортирует React/Express зависимости

#### **Шаг 1.2 - Shared контракты:**
- [ ] Все базовые Entity определены (User, Wallet, ChatSession, etc.)
- [ ] API DTOs созданы для ключевых эндпоинтов
- [ ] Схемы валидации добавлены
- [ ] Общие константы вынесены

#### **Шаг 1.3 - Запрет скрытых зависимостей:**
- [ ] Frontend не содержит прямых вызовов OpenAI/YooKassa
- [ ] Все внешние API идут через backend
- [ ] Legacy код помечен @deprecated

#### **Шаг 1.4 - Правила импортов:**
- [ ] Нет импортов `../server` в `src/`
- [ ] Нет импортов `../src` в `server/`
- [ ] Shared не импортирует ничего из src/server

#### **Шаг 1.5 - Единая точка доступа:**
- [ ] `src/services/api.ts` - единственный API клиент
- [ ] Сервисы сгруппированы по доменам (chatApi, walletApi, etc.)
- [ ] Все компоненты используют api.ts, не fetch()

#### **Шаг 1.6 - Контрольный прогон:**
- [ ] Проект собирается без ошибок
- [ ] Авторизация работает
- [ ] Чат сессия + отправка сообщения работает
- [ ] Получение баланса кошелька работает
- [ ] Shared контракты используются минимум в 1-2 местах

---

## 🎉 **Результат: Поддерживаемый код!**

Теперь любой разработчик (включая джуна) сможет:
- **Быстро найти код** - четкая структура папок
- **Понять архитектуру** - строгие границы между слоями
- **Безопасно добавлять фичи** - единые контракты и правила
- **Избежать багов** - типизация и валидация на всех уровнях

**Код готов к долгосрочной поддержке и масштабированию!** 🚀

---

**Zen Mind Mate** - это не просто приложение, а полноценная экосистема психологической поддержки, построенная на принципах эмпатии, доступности и технологического совершенства.