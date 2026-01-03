# 🧠 Zen Mind Mate - ИИ Психолог 🤖💬

**Профессиональная психологическая поддержка с помощью искусственного интеллекта**

*AI-психолог Марк в стиле Михаила Лабковского • Круглосуточная поддержка • Голосовые сессии • Медитации • Вдохновляющие цитаты*

[![React](https://img.shields.io/badge/React-18.3.1-blue.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8.3-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![SQLite](https://img.shields.io/badge/SQLite-3.12.0-blue.svg)](https://www.sqlite.org/)
[![OpenAI](https://img.shields.io/badge/OpenAI-GPT--4o-orange.svg)](https://openai.com/)

## 🌟 Возможности

### 🧠 **AI-Психолог Марк**
- **Профессиональная поддержка** в стиле Михаила Лабковского
- **Глубокий анализ проблем** и ситуаций
- **Персонализированные рекомендации** на основе профиля пользователя
- **Память разговоров** - ИИ помнит предыдущие сессии
- **Эмпатичный и поддерживающий подход**

### 💬 **Чат с психологом**
- **Безлимитный текстовый чат** (доступен бесплатно)
- **Интеллектуальные ответы** на основе контекста
- **Поддержка нескольких языков** (русский основной)
- **История переписки** с возможностью просмотра

### 🎤 **Голосовые сессии**
- **Аудио звонки** с ИИ-психологом
- **Распознавание речи** (OpenAI Whisper для iOS, Browser STT для других платформ)
- **Синтез речи** с естественной интонацией
- **Автоматическое управление** паузами между репликами
- **Стабильная работа** на всех устройствах, включая iPhone

### 🧘 **Медитации и практики**
- **Коллекция медитаций** для релаксации
- **Голосовое сопровождение** практик
- **Разные темы**: осознанность, стресс, сон, концентрация
- **Персонализированные рекомендации**

### 💭 **Мудрые фразы**
- **Коллекция вдохновляющих цитат** от известных психологов и мыслителей
- **Система лайков** и сохранения любимых фраз
- **Ежедневные рекомендации** новых цитат
- **Поиск и фильтрация** по темам

### 👤 **Персональный профиль**
- **Отслеживание прогресса** и статистики использования
- **История сессий** (чат, звонки, медитации)
- **Настройки предпочтений**
- **Статистика активности**

### 💰 **Система кошелька**
- **💳 Пополнение баланса** - пользователи пополняют кошелек рублями
- **📞 Аудио звонки**: 8 ₽ за минуту разговора с ИИ-психологом
- **💬 Текстовый чат**: 0.2 ₽ за слово (токен) в разговоре с ИИ
- **🧘 Медитации**: бесплатно для всех пользователей
- **💭 Мудрые фразы**: бесплатно для всех пользователей

**Примеры расчета стоимости:**
- **Короткий звонок** (5 мин): 5 × 8₽ = 40₽
- **Длинный разговор** (30 мин): 30 × 8₽ = 240₽
- **Чат сессия** (1000 слов): 1000 × 0.2₽ = 200₽

## 🚀 Быстрый старт

### 📋 Предварительные требования

- **Node.js** 18+ и **npm**
- **Git** для клонирования репозитория
- **OpenAI API ключ** для работы ИИ
- **SQLite3** (для базы данных)

### 1. 📥 Клонирование репозитория

```bash
git clone https://github.com/RockInMyHead/psycholog_windexs.git
cd psycholog_windexs
```

### 2. 📦 Установка зависимостей

```bash
# Установка зависимостей фронтенда
npm install

# Установка зависимостей сервера (опционально, для локальной разработки)
cd server
npm install
cd ..
```

### 3. ⚙️ Настройка переменных окружения

```bash
# Копирование примера конфигурации
cp .env.example .env
```

Отредактируйте `.env` файл:

```env
# ===========================================
# FRONTEND CONFIGURATION
# ===========================================
# OpenAI API key is NOT needed in frontend - all AI calls go through backend

# ===========================================
# SERVER CONFIGURATION
# ===========================================
PORT=1033
NODE_ENV=development

# ===========================================
# DATABASE CONFIGURATION
# ===========================================
DATABASE_URL=./zen-mind-mate.db

# ===========================================
# PAYMENT CONFIGURATION (YooKassa)
# ===========================================
YOOKASSA_SHOP_ID=your-shop-id
YOOKASSA_SECRET_KEY=your-secret-key
YOOKASSA_RETURN_URL=https://your-domain.com/wallet

# ===========================================
# PROXY CONFIGURATION (optional)
# ===========================================
USE_PROXY=false
PROXY_HOST=proxy.example.com
PROXY_PORT=8080
PROXY_USERNAME=username
PROXY_PASSWORD=password

# ===========================================
# DEVELOPMENT OPTIONS
# ===========================================
ENABLE_MOCK_API=false  # Включить мок-ответы для тестирования
VITE_DEBUG_MODE=true   # Детальное логирование
```

### 4. 🏃‍♂️ Запуск в режиме разработки

```bash
# Запуск фронтенда (порт 5173)
npm run dev

# В отдельном терминале - запуск сервера (порт 1033)
cd server && npm run dev
```

**Приложение будет доступно по адресу:** http://localhost:5173

### 5. 🏗️ Сборка для продакшена

```bash
# Сборка фронтенда
npm run build

# Превью продакшен сборки
npm run preview
```

## 🏛️ Архитектура и структура проекта

### 📁 Корневая структура

```
zen-mind-mate/
├── 📁 src/                          # Frontend (React + TypeScript)
├── 📁 server/                       # Backend (Node.js + Express)
├── 📁 pay/                          # Модуль платежей YooKassa
├── 📁 pay-module/                   # Альтернативный модуль платежей
├── 📁 public/                       # Статические файлы
├── 📁 dist/                         # Продакшен сборка (после build)
├── 📄 package.json                  # Зависимости и скрипты
├── 📄 vite.config.ts                # Конфигурация Vite
├── 📄 tailwind.config.ts            # Конфигурация Tailwind CSS
├── 📄 tsconfig.json                 # Конфигурация TypeScript
├── 📄 .env.example                  # Пример переменных окружения
└── 📄 README.md                     # Эта документация
```

### 🎨 Frontend структура (`src/`)

```
src/
├── 📁 components/                   # Переиспользуемые UI компоненты
│   ├── ui/                         # Базовые компоненты (shadcn/ui)
│   └── Navigation.tsx              # Навигационная панель
├── 📁 pages/                       # Страницы приложения
│   ├── AudioCall.tsx               # Страница голосовых звонков
│   ├── Chat.tsx                    # Страница текстового чата
│   ├── Auth.tsx                    # Авторизация/Регистрация
│   ├── Meditations.tsx             # Галерея медитаций
│   └── Index.tsx                   # Главная страница
├── 📁 hooks/                       # Пользовательские React хуки
│   ├── useTTS.ts                   # Хук для синтеза речи
│   ├── useTranscription.ts         # Хук для распознавания речи
│   ├── useLLM.ts                   # Хук для работы с ИИ
│   ├── useVAD.ts                   # Хук обнаружения голоса
│   └── useAudioCapture.ts          # Хук захвата аудио
├── 📁 services/                    # Сервисы для API
│   ├── api.ts                      # Основной API клиент
│   ├── openai.ts                   # Интеграция с OpenAI
│   └── payment.ts                  # Платежные сервисы
├── 📁 contexts/                    # React контексты
│   └── AuthContext.tsx             # Контекст аутентификации
├── 📁 db/                          # Конфигурация базы данных
│   ├── schema.ts                   # Схема БД (Drizzle ORM)
│   └── migrations.ts               # Миграции БД
└── 📁 utils/                       # Утилиты
    └── debug.ts                    # Отладочные утилиты
```

### ⚙️ Backend структура (`server/`)

```
server/
├── 📄 app.js                       # Главный Express сервер
├── 📄 database.js                  # Работа с БД и бизнес-логика
├── 📄 logger.js                    # Логирование
├── 📄 package.json                 # Зависимости сервера
└── 📄 no-ext                       # Служебные файлы
```

### 💰 Структура платежных модулей

```
pay/ & pay-module/
├── 📄 index.js                     # Основной экспорт
├── 📁 lib/                        # Библиотеки платежей
│   ├── payment-service.js         # Сервис платежей
│   ├── subscription-manager.js    # Управление подписками
│   └── yookassa-client.js         # Клиент YooKassa
├── 📁 config/                     # Конфигурация
├── 📁 examples/                   # Примеры использования
├── 📁 docs/                       # Документация
└── 📄 README.md                   # Описание модуля
```

## 🔌 API и интеграции

### 🤖 OpenAI интеграция

#### **Используемые модели и сервисы:**
- **GPT-4o** - основной ИИ для психологических консультаций
  - Контекстная память разговоров
  - Персонализация на основе профиля пользователя
  - Эмпатичный и профессиональный стиль общения
- **Whisper** - распознавание речи (для мобильных устройств)
  - Поддержка русского языка
  - Оптимизация для iOS (Safari)
- **TTS API** - синтез речи с естественной интонацией
  - Множество голосов на выбор
  - Поддержка русского языка

#### **Оптимизации для производительности:**
- **Retry логика** с экспоненциальным backoff
- **Кэширование ответов** для часто задаваемых вопросов
- **Rate limiting** для предотвращения перегрузок
- **Fallback стратегии** при недоступности API

### 💰 Платежная система (YooKassa)

#### **Модель оплаты:**
- **Pay-as-you-go** - оплата по факту использования
- **Пополнение кошелька** - пользователи вносят деньги на баланс
- **Списание по тарифам** - автоматическое списание за услуги

#### **Тарифы:**
- **Аудио звонки**: 8 ₽ за минуту
- **Текстовый чат**: 0.2 ₽ за слово (токен)
- **Медитации**: бесплатно
- **Цитаты**: бесплатно

#### **Поддерживаемые функции:**
- Создание платежных ссылок для пополнения
- Проверка статуса платежей через API
- Управление балансом кошелька
- Автоматическое списание за услуги
- Вебхуки для обновления баланса
- История транзакций с фильтрацией

#### **Безопасность платежей:**
- **Idempotency keys** для предотвращения дублирования
- **Webhook verification** с цифровой подписью
- **PCI DSS compliance** через YooKassa
- **SSL/TLS** шифрование всех транзакций

## 📡 API Документация

### 🎯 **Базовая информация**
- **Base URL**: `https://your-domain.com/api`
- **Authentication**: Cookie-based sessions
- **Content-Type**: `application/json`
- **Rate Limiting**: 100 requests/minute per user

### 👤 **Аутентификация**

#### **POST /api/auth/register**
Регистрация нового пользователя

**Request:**
```json
{
  "email": "user@example.com",
  "password": "securepassword",
  "name": "Имя Пользователя"
}
```

**Response:**
```json
{
  "user": {
    "id": "user_123",
    "email": "user@example.com",
    "name": "Имя Пользователя",
    "createdAt": "2024-01-01T00:00:00Z"
  },
  "sessionId": "session_456"
}
```

#### **POST /api/auth/login**
Вход в систему

**Request:**
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```

#### **GET /api/auth/session**
Получение информации о текущей сессии

**Response:**
```json
{
  "user": {
    "id": "user_123",
    "email": "user@example.com",
    "name": "Имя Пользователя"
  },
  "isAuthenticated": true
}
```

### 💬 **Чат с ИИ-психологом**

#### **POST /api/chat/sessions**
Создание новой сессии чата

**Request:**
```json
{
  "userId": "user_123",
  "title": "Помощь с тревогой"
}
```

**Response:**
```json
{
  "id": "session_789",
  "userId": "user_123",
  "title": "Помощь с тревогой",
  "createdAt": "2024-01-01T00:00:00Z",
  "status": "active"
}
```

#### **POST /api/chat/messages**
Отправка сообщения в чат

**Request:**
```json
{
  "sessionId": "session_789",
  "userId": "user_123",
  "content": "У меня проблемы со сном",
  "role": "user"
}
```

**Response:**
```json
{
  "id": "message_101",
  "sessionId": "session_789",
  "content": "Я понимаю вашу проблему. Давайте разберемся вместе...",
  "role": "assistant",
  "createdAt": "2024-01-01T00:00:00Z",
  "cost": 1.50
}
```

#### **GET /api/chat/sessions/:sessionId/messages**
Получение истории сообщений сессии

**Response:**
```json
[
  {
    "id": "message_100",
    "content": "У меня проблемы со сном",
    "role": "user",
    "createdAt": "2024-01-01T00:00:00Z"
  },
  {
    "id": "message_101",
    "content": "Я понимаю вашу проблему...",
    "role": "assistant",
    "createdAt": "2024-01-01T00:00:01Z",
    "cost": 1.50
  }
]
```

### 📞 **Аудио звонки**

#### **POST /api/audio-calls**
Создание аудио звонка

**Request:**
```json
{
  "userId": "user_123"
}
```

**Response:**
```json
{
  "id": "call_456",
  "userId": "user_123",
  "startedAt": "2024-01-01T00:00:00Z",
  "status": "active"
}
```

#### **PUT /api/audio-calls/:callId/end**
Завершение аудио звонка

**Request:**
```json
{
  "duration": 300
}
```

**Response:**
```json
{
  "id": "call_456",
  "duration": 300,
  "endedAt": "2024-01-01T00:05:00Z",
  "cost": 40.00,
  "status": "completed"
}
```

### 🎵 **Аудио сервисы**

#### **POST /api/audio/transcriptions**
Распознавание речи из аудио файла

**Request:** `multipart/form-data`
- `file`: аудио файл (WAV, MP3, M4A)

**Response:**
```json
{
  "text": "Здравствуйте, я нуждаюсь в помощи",
  "language": "ru",
  "duration": 3.5
}
```

#### **POST /api/audio/speech**
Генерация речи из текста

**Request:**
```json
{
  "text": "Здравствуйте! Я Марк, ваш психолог.",
  "voice": "alloy",
  "speed": 1.0
}
```

**Response:** Audio stream (MP3)

### 💰 **Кошелек и платежи**

#### **GET /api/wallet**
Получение баланса кошелька

**Query:** `?userId=user_123`

**Response:**
```json
{
  "balance": 500.00,
  "balanceKopecks": 50000,
  "transactions": [
    {
      "id": "txn_123",
      "type": "credit",
      "amount": 300.00,
      "createdAt": "2024-01-01T00:00:00Z",
      "description": "Пополнение баланса"
    }
  ]
}
```

#### **POST /api/wallet/topup**
Пополнение баланса

**Request:**
```json
{
  "userId": "user_123",
  "amount": 500,
  "meta": {
    "paymentMethod": "yookassa",
    "description": "Пополнение через сайт"
  }
}
```

**Response:**
```json
{
  "paymentUrl": "https://yookassa.ru/payment/...",
  "paymentId": "payment_789"
}
```

#### **POST /api/wallet/debit**
Списание с баланса

**Request:**
```json
{
  "userId": "user_123",
  "amount": 8.00,
  "reason": "voice_call",
  "idempotencyKey": "call_456_minute_1"
}
```

### 🧘 **Медитации**

#### **POST /api/meditations**
Запись завершенной медитации

**Request:**
```json
{
  "userId": "user_123",
  "meditationTitle": "Утренняя практика осознанности",
  "duration": 600,
  "rating": 5,
  "notes": "Отличная сессия, чувствую спокойствие"
}
```

#### **GET /api/users/:userId/meditations**
Получение истории медитаций пользователя

**Response:**
```json
[
  {
    "id": "med_123",
    "title": "Утренняя практика осознанности",
    "duration": 600,
    "rating": 5,
    "completedAt": "2024-01-01T07:00:00Z"
  }
]
```

### 💭 **Цитаты**

#### **GET /api/quotes**
Получение случайных цитат

**Query:** `?limit=5&category=stress`

**Response:**
```json
[
  {
    "id": "quote_123",
    "text": "Спокойствие - не отсутствие шума, а мастерство его игнорировать",
    "author": "Михаил Лабковский",
    "category": "stress",
    "likesCount": 1250
  }
]
```

#### **POST /api/quotes/:quoteId/toggle-like**
Лайк/дизлайк цитаты

### 👤 **Профиль пользователя**

#### **GET /api/user-profiles/:userId**
Получение профиля пользователя

**Response:**
```json
{
  "userId": "user_123",
  "personalityTraits": "Интроверт, аналитический склад ума",
  "communicationStyle": "Предпочитает письменное общение",
  "currentConcerns": "Проблемы со сном, стресс на работе",
  "emotionalState": "Тревожный",
  "totalSessions": 15,
  "lastActivity": "2024-01-01T10:00:00Z"
}
```

#### **PUT /api/user-profiles/:userId**
Обновление профиля

**Request:**
```json
{
  "personalityTraits": "Интроверт, аналитический склад ума",
  "communicationStyle": "Предпочитает письменное общение",
  "currentConcerns": "Проблемы со сном, стресс на работе"
}
```

### 🧠 **Память и история**

#### **GET /api/memory/:userId/:type**
Получение памяти пользователя

**Types:** `voice`, `chat`, `general`

#### **POST /api/memory/:userId/:type/append**
Добавление в память

**Request:**
```json
{
  "content": "Пользователь упомянул проблемы с родителями",
  "importance": "high"
}
```

### 📊 **Статистика**

#### **GET /api/users/:userId/stats**
Общая статистика пользователя

**Response:**
```json
{
  "totalChatSessions": 25,
  "totalAudioCalls": 8,
  "totalMeditationMinutes": 1200,
  "totalQuotesViewed": 150,
  "lastActivity": "2024-01-01T10:00:00Z",
  "totalSpent": 320.50
}
```

### 🔧 **Служебные эндпоинты**

#### **GET /health**
Проверка здоровья сервера

**Response:**
```json
{
  "status": "OK",
  "timestamp": "2024-01-01T10:00:00Z",
  "version": "1.0.0"
}
```

#### **GET /api/models**
Получение доступных моделей OpenAI

**Response:**
```json
{
  "models": [
    "gpt-4o",
    "gpt-4o-mini",
    "whisper-1",
    "tts-1"
  ]
}
```

### 🗄️ База данных (SQLite + Drizzle ORM)

**Основные таблицы:**
- `users` - пользователи
- `chat_sessions` - сессии чата
- `audio_calls` - аудио звонки
- `meditations` - медитации
- `quotes` - цитаты
- `wallets` - кошельки пользователей
- `wallet_transactions` - транзакции кошелька
- `user_stats` - статистика пользователей

## 🚀 Развертывание

### 🌐 Продакшн развертывание

#### **Подготовка сервера**

**Системные требования:**
- Ubuntu 20.04+ / CentOS 8+ / Debian 11+
- Root или sudo доступ
- Домен с SSL сертификатом

**Установка зависимостей:**
```bash
# Обновление системы
sudo apt update && sudo apt upgrade -y

# Установка Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Установка nginx
sudo apt install nginx -y

# Установка certbot (для SSL)
sudo apt install certbot python3-certbot-nginx -y

# Установка SQLite3
sudo apt install sqlite3 -y
```

#### **Шаг 1: SSL сертификаты**

```bash
# Получение Let's Encrypt сертификата
sudo certbot --nginx -d your-domain.com

# Проверка автообновления
sudo certbot renew --dry-run
```

#### **Шаг 2: Клонирование и настройка**

```bash
# Клонирование репозитория
git clone https://github.com/RockInMyHead/psycholog_windexs.git
cd psycholog_windexs

# Установка зависимостей
npm install
cd server && npm install && cd ..

# Настройка переменных окружения
cp .env.example .env
nano .env  # Отредактируйте API ключи и настройки
```

#### **Шаг 3: Сборка и развертывание**

```bash
# Сборка фронтенда
npm run build

# Создание директорий
sudo mkdir -p /var/www/zen-mind-mate
sudo mkdir -p /opt/zen-mind-mate
sudo mkdir -p /var/log/zen-mind-mate

# Копирование файлов
sudo cp -r dist/* /var/www/zen-mind-mate/
sudo cp -r server/* /opt/zen-mind-mate/

# Настройка прав
sudo chown -R www-data:www-data /var/www/zen-mind-mate
sudo chown -R nodejs:nodejs /opt/zen-mind-mate
```

#### **Шаг 4: Настройка systemd сервиса**

```bash
# Создание пользователя для сервиса
sudo useradd -r -s /bin/false nodejs

# Копирование и редактирование unit файла
sudo cp psycholog-api.service /etc/systemd/system/
sudo nano /etc/systemd/system/psycholog-api.service

# Содержимое psycholog-api.service:
[Unit]
Description=Zen Mind Mate API Server
After=network.target

[Service]
Type=simple
User=nodejs
WorkingDirectory=/opt/zen-mind-mate
ExecStart=/usr/bin/node app.js
Restart=always
RestartSec=5
Environment=NODE_ENV=production
Environment=PORT=1033

# Логи
StandardOutput=journal
StandardError=journal
SyslogIdentifier=zen-mind-mate

[Install]
WantedBy=multi-user.target

# Запуск сервиса
sudo systemctl daemon-reload
sudo systemctl enable psycholog-api
sudo systemctl start psycholog-api

# Проверка статуса
sudo systemctl status psycholog-api
```

#### **Шаг 5: Настройка nginx**

```bash
# Копирование и настройка конфигурации
sudo cp nginx.conf /etc/nginx/sites-available/zen-mind-mate
sudo nano /etc/nginx/sites-available/zen-mind-mate

# Активация сайта
sudo ln -s /etc/nginx/sites-available/zen-mind-mate /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

#### **Шаг 6: Настройка firewall**

```bash
# UFW (Ubuntu)
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

# Или firewalld (CentOS)
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

#### **Шаг 7: Настройка бэкапов**

```bash
# Создание скрипта бэкапа
sudo nano /opt/zen-mind-mate/backup.sh

#!/bin/bash
BACKUP_DIR="/opt/zen-mind-mate/backups"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR
sqlite3 zen-mind-mate.db ".backup $BACKUP_DIR/backup_$DATE.db"

# Удаление бэкапов старше 30 дней
find $BACKUP_DIR -name "backup_*.db" -mtime +30 -delete

# Настройка cron
sudo crontab -e
# Добавить: 0 2 * * * /opt/zen-mind-mate/backup.sh
```

#### **Шаг 8: Проверка развертывания**

```bash
# Проверка доступности
curl -I https://your-domain.com

# Проверка API
curl https://your-domain.com/api/health

# Проверка базы данных
sudo -u nodejs sqlite3 /opt/zen-mind-mate/zen-mind-mate.db "SELECT COUNT(*) FROM users;"

# Проверка логов
sudo journalctl -u psycholog-api -f
```

### 🔄 **Обновление продакшена (Zero-downtime)**

```bash
# На сервере
cd /opt/zen-mind-mate

# Создание бэкапа
cp zen-mind-mate.db zen-mind-mate.db.backup

# Обновление кода
git pull origin main
npm install

# Остановка сервиса
sudo systemctl stop psycholog-api

# Сборка фронтенда
cd ..
npm run build
sudo cp -r dist/* /var/www/zen-mind-mate/

# Запуск сервиса
sudo systemctl start psycholog-api

# Проверка
curl https://your-domain.com/api/health
```

### 🐳 **Docker развертывание**

#### **Dockerfile:**
```dockerfile
FROM node:20-alpine

# Системные зависимости
RUN apk add --no-cache sqlite ffmpeg

# Пользователь
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

WORKDIR /app

# Зависимости
COPY package*.json ./
COPY server/package*.json ./server/
RUN npm ci --only=production

# Исходный код
COPY . .

# Сборка фронтенда
RUN npm run build

USER nodejs

EXPOSE 1033 5173

CMD ["node", "server/app.js"]
```

#### **docker-compose.yml:**
```yaml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "1033:1033"
      - "5173:5173"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=./data/app.db
    volumes:
      - ./data:/app/data
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/ssl/certs
    depends_on:
      - app
    restart: unless-stopped
```

### 🔧 **Переменные окружения для продакшена**

```env
# ===========================================
# PRODUCTION CONFIGURATION
# ===========================================
NODE_ENV=production
PORT=1033
DATABASE_URL=/opt/zen-mind-mate/zen-mind-mate.db

# ===========================================
# OPENAI CONFIGURATION (BACKEND ONLY)
# ===========================================
OPENAI_API_KEY=sk-your-server-only-openai-key-here
OPENAI_CHAT_MODEL=gpt-4o
OPENAI_STT_MODEL=whisper-1
OPENAI_TTS_MODEL=tts-1
# Frontend does not need access to OpenAI keys - all AI calls go through backend

# ===========================================
# PAYMENT CONFIGURATION
# ===========================================
YOOKASSA_SHOP_ID=your-shop-id
YOOKASSA_SECRET_KEY=your-secret-key
YOOKASSA_RETURN_URL=https://your-domain.com/wallet

# ===========================================
# LOGGING & MONITORING
# ===========================================
LOG_LEVEL=info
ENABLE_METRICS=true
METRICS_PORT=9090

# ===========================================
# SECURITY
# ===========================================
CORS_ORIGIN=https://your-domain.com
SESSION_SECRET=your-super-secret-session-key
```

## 🛠️ Разработка и отладка

### 🎯 Доступные скрипты

```bash
# Разработка
npm run dev              # Запуск dev сервера
npm run dev:https        # Запуск с HTTPS

# Сборка
npm run build           # Продакшен сборка
npm run preview         # Превью продакшен сборки

# Качество кода
npm run lint            # Проверка ESLint
```

### 🔍 Отладка аудио функций

**Включите детальное логирование:**
```env
VITE_DEBUG_MODE=true
```

**Проверьте логи в браузере:**
- Откройте DevTools (F12)
- Перейдите на вкладку Console
- Ищите логи с префиксами: `[STT]`, `[TTS]`, `[AudioCall]`

### 🧪 Тестирование

**Запуск платежного модуля:**
```bash
cd pay-module
npm test
```

**Проверка API:**
```bash
# Тест подключения к OpenAI
curl -X POST http://localhost:1033/api/test-openai

# Тест базы данных
curl http://localhost:1033/api/health
```

## 📚 Документация

### 📖 Основная документация
- **[API_SETUP.md](API_SETUP.md)** - Настройка OpenAI API
- **[DEPLOY.md](DEPLOY.md)** - Подробное руководство по развертыванию
- **[QUICKSTART_DEPLOY.md](QUICKSTART_DEPLOY.md)** - Быстрое развертывание

### 💰 Платежи
- **[YOOKASSA_WEBHOOK_SETUP.md](YOOKASSA_WEBHOOK_SETUP.md)** - Настройка вебхуков
- **[PRICING_MODEL.md](PRICING_MODEL.md)** - Модель ценообразования
- **[pay/README.md](pay/README.md)** - Документация платежного модуля

### 🏗️ Архитектура
- **[PRODUCTION_ENV.md](PRODUCTION_ENV.md)** - Продакшн окружение
- **[DEPLOY_COMMANDS.txt](DEPLOY_COMMANDS.txt)** - Команды деплоя
- **[SERVER_CHECK_COMMANDS.txt](SERVER_CHECK_COMMANDS.txt)** - Команды проверки сервера

## 🛠️ Технологии

- **Frontend**: React + TypeScript + Vite
- **UI**: Shadcn/ui + Tailwind CSS
- **Database**: SQLite + Drizzle ORM
- **AI**: OpenAI GPT-5.1
- **Authentication**: JWT-based
- **Proxy**: HTTPS-proxy-agent для обхода ограничений

## 📁 Монорепо структура проекта

```
zen-mind-mate/
├── 📁 apps/                          # Приложения
│   ├── 📱 web/                       # React Frontend
│   │   └── src/                      # Исходный код
│   └── 🔧 api/                       # Express Backend
│       └── src/                      # Исходный код
│
├── 📦 packages/                      # Переиспользуемые пакеты
│   ├── 🔗 shared/                    # Общие типы и валидации
│   └── 🗃️ database/                  # База данных
│
├── 🛠️ tools/                         # Инструменты
│   ├── 🐳 docker/                    # Docker конфигурации
│   └── 📋 scripts/                   # Скрипты развертывания
│
├── 📚 docs/                          # Документация
│   ├── 📋 ARCHITECTURE.md           # Архитектура проекта
│   ├── 🚀 DEPLOY.md                 # Развертывание
│   └── 🔌 API.md                    # API документация
│
├── 📦 package.json                   # Root конфигурация
├── 🐳 docker-compose.yml            # Разработка с Docker
└── 📋 nx.json                       # Nx workspace
```

