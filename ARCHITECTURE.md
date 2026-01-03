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

## 📁 Детальная структура проекта

### 🎨 Frontend Architecture (React + TypeScript)

```
src/
├── 📱 pages/                          # Страницы приложения
│   ├── Index.tsx                     # Главная страница
│   ├── Auth.tsx                      # Авторизация/Регистрация
│   ├── Chat.tsx                      # Текстовый чат с ИИ
│   ├── AudioCall.tsx                 # Голосовые сессии
│   ├── Meditations.tsx               # Галерея медитаций
│   ├── Quotes.tsx                    # Цитаты и аффирмации
│   ├── Profile.tsx                   # Личный кабинет
│   └── Subscription.tsx              # Пополнение кошелька
│
├── 🧩 components/                     # Переиспользуемые компоненты
│   ├── Navigation.tsx                # Навигационная панель
│   └── ui/                           # Базовые UI компоненты
│       ├── button.tsx
│       ├── card.tsx
│       ├── input.tsx
│       └── ...
│
├── 🎣 hooks/                         # Пользовательские хуки
│   ├── useTTS.ts                     # Синтез речи
│   ├── useTranscription.ts           # Распознавание речи
│   ├── useLLM.ts                     # Работа с ИИ
│   ├── useVAD.ts                     # Обнаружение голоса
│   ├── useAudioCapture.ts            # Захват аудио
│   ├── useBrowserSTT.ts              # Браузерное STT
│   └── useOpenAISTT.ts               # OpenAI STT
│
├── 🔧 services/                      # Сервисы API
│   ├── api.ts                        # Основной API клиент
│   ├── openai.ts                     # OpenAI интеграция
│   └── payment.ts                    # Платежные сервисы
│
├── 📊 db/                           # Конфигурация БД
│   ├── schema.ts                     # Drizzle schema
│   └── migrations.ts                 # Миграции
│
├── 🎭 contexts/                      # React контексты
│   └── AuthContext.tsx               # Контекст аутентификации
│
└── 🎨 styles/                        # Стилизация
    ├── index.css                     # Глобальные стили
    └── components/                   # Компонентные стили
```

### ⚙️ Backend Architecture (Node.js + Express)

```
server/
├── 🚀 app.js                         # Главный Express сервер
│   ├── 🔐 Authentication             # JWT + Sessions
│   ├── 🛡️  Authorization             # Role-based access
│   ├── 📊 API Routes                 # RESTful endpoints
│   ├── 🧠 AI Integration             # OpenAI proxy
│   └── 💰 Payment Processing         # YooKassa webhooks
│
├── 💾 database.js                    # Бизнес-логика + Drizzle ORM
│   ├── 👥 User Management           # CRUD операции
│   ├── 💬 Chat Sessions             # Управление диалогами
│   ├── 📞 Audio Calls               # Голосовые сессии
│   ├── 🧘 Meditation Tracking       # Статистика медитаций
│   ├── 💭 Quote Management          # Управление цитатами
│   ├── 💰 Wallet System             # Кошелек и транзакции
│   └── 📈 Analytics                 # Статистика пользователей
│
└── 📝 logger.js                      # Централизованное логирование
    ├── 📊 Winston Logger            # Структурированные логи
    ├── 🔍 Request Tracing           # Отслеживание запросов
    └── 📋 Error Monitoring          # Мониторинг ошибок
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
        string idempotency_key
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

---

**Zen Mind Mate** - это не просто приложение, а полноценная экосистема психологической поддержки, построенная на принципах эмпатии, доступности и технологического совершенства.