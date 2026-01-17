# users — Управление пользователями

## Обзор

Модуль `users` обеспечивает полное управление пользователями системы: регистрацию, аутентификацию, управление профилями, безопасность и аналитику использования.

## Архитектура

```
users/
├── users.service.js    # Бизнес-логика пользователей
├── users.routes.js     # REST API
├── users.repo.js       # Работа с БД
└── users.validators.js # Joi схемы валидации
```

## Схема базы данных

```sql
-- Пользователи
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  role TEXT DEFAULT 'user',                -- 'user', 'admin', 'moderator'
  status TEXT DEFAULT 'active',            -- 'active', 'suspended', 'deleted'
  email_verified BOOLEAN DEFAULT FALSE,
  email_verification_token TEXT,
  password_reset_token TEXT,
  password_reset_expires INTEGER,
  last_login_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Профили пользователей
CREATE TABLE user_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_data TEXT NOT NULL,              -- JSON с профильной информацией
  preferences TEXT,                        -- JSON с настройками
  updated_at INTEGER NOT NULL
);

-- Сессии пользователей
CREATE TABLE user_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT UNIQUE NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- Индексы
CREATE INDEX users_email_idx ON users(email);
CREATE INDEX users_status_idx ON users(status);
CREATE INDEX user_sessions_user_id_idx ON user_sessions(user_id);
CREATE INDEX user_sessions_token_idx ON user_sessions(token);
```

## API Endpoints

### POST /api/auth/register

Регистрация нового пользователя.

**Запрос:**
```json
{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "Иван Иванов",
  "acceptTerms": true
}
```

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "user": {
      "id": "usr_abc123",
      "email": "user@example.com",
      "name": "Иван Иванов",
      "role": "user",
      "status": "active"
    },
    "session": {
      "token": "jwt_token_here",
      "expiresAt": 1703213456789
    }
  }
}
```

### POST /api/auth/login

Аутентификация пользователя.

**Запрос:**
```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "user": {
      "id": "usr_abc123",
      "email": "user@example.com",
      "name": "Иван Иванов"
    },
    "session": {
      "token": "jwt_token_here",
      "expiresAt": 1703213456789
    }
  }
}
```

### GET /api/auth/session

Проверка активной сессии.

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "user": {
      "id": "usr_abc123",
      "email": "user@example.com",
      "name": "Иван Иванов",
      "role": "user"
    },
    "session": {
      "expiresAt": 1703213456789
    }
  }
}
```

### GET /api/users/:userId/profile

Получение профиля пользователя.

**Ответ:**
```json
{
  "ok": true,
  "data": {
    "id": "prof_def456",
    "userId": "usr_abc123",
    "profileData": {
      "age": 30,
      "gender": "male",
      "occupation": "developer",
      "issues": ["anxiety", "stress"],
      "goals": ["better_sleep", "stress_management"]
    },
    "preferences": {
      "theme": "dark",
      "notifications": true,
      "language": "ru"
    }
  }
}
```

### PUT /api/users/:userId/profile

Обновление профиля пользователя.

**Запрос:**
```json
{
  "profileData": {
    "age": 31,
    "issues": ["anxiety", "stress", "depression"]
  },
  "preferences": {
    "notifications": false
  }
}
```

## UsersService — бизнес-логика

### register — регистрация пользователя

```javascript
async register(email, password, name) {
  // Валидация входных данных
  this.validateRegistrationData(email, password, name);

  // Проверка существующего пользователя
  const existingUser = await usersRepo.findByEmail(email);
  if (existingUser) {
    throw new Error('User with this email already exists');
  }

  // Хэширование пароля
  const passwordHash = await bcrypt.hash(password, 12);

  // Создание пользователя
  const userData = {
    id: generateId(),
    email: email.toLowerCase().trim(),
    passwordHash,
    name: name.trim(),
    emailVerified: false,
    status: 'active',
    role: 'user',
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  const user = await usersRepo.create(userData);

  // Создание профиля по умолчанию
  await profilesService.createProfile(user.id, {
    name,
    age: null,
    gender: null,
    issues: [],
    goals: []
  });

  // Создание сессии
  const session = await authService.createSession(user.id);

  // Отправка приветственного email
  await emailService.sendWelcomeEmail(user.email, user.name);

  // Логирование
  logger.structuredLog('info', 'users', 'User registered', null, {
    userId: user.id,
    email: user.email
  });

  return { user, session };
}
```

### login — аутентификация

```javascript
async login(email, password) {
  // Поиск пользователя
  const user = await usersRepo.findByEmail(email.toLowerCase().trim());
  if (!user) {
    throw new Error('Invalid email or password');
  }

  // Проверка статуса
  if (user.status !== 'active') {
    throw new Error('Account is not active');
  }

  // Проверка пароля
  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) {
    // Логирование неудачной попытки
    await securityService.logFailedLogin(user.id, req.ip);
    throw new Error('Invalid email or password');
  }

  // Обновление времени последнего входа
  await usersRepo.updateLastLogin(user.id);

  // Создание сессии
  const session = await authService.createSession(user.id, {
    ipAddress: req.ip,
    userAgent: req.headers['user-agent']
  });

  // Логирование успешного входа
  logger.structuredLog('info', 'users', 'User logged in', null, {
    userId: user.id,
    ipAddress: req.ip
  });

  return { user, session };
}
```

### updateProfile — обновление профиля

```javascript
async updateProfile(userId, profileData, preferences) {
  // Проверка доступа
  const user = await usersRepo.findById(userId);
  if (!user) {
    throw new Error('User not found');
  }

  // Валидация данных профиля
  this.validateProfileData(profileData);

  // Обновление профиля
  const profile = await profilesService.updateProfile(userId, {
    profileData: JSON.stringify(profileData),
    preferences: JSON.stringify(preferences),
    updatedAt: Date.now()
  });

  // Обновление рекомендаций на основе профиля
  await recommendationsService.updateRecommendations(userId, profileData);

  return profile;
}
```

## Аутентификация и авторизация

### JWT токены

```javascript
// Создание JWT токена
createToken(userId, sessionId) {
  return jwt.sign(
    {
      userId,
      sessionId,
      type: 'access'
    },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
}

// Валидация токена
validateToken(token) {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded;
  } catch (error) {
    return null;
  }
}
```

### Сессии

```javascript
async createSession(userId, metadata = {}) {
  const sessionData = {
    id: generateId(),
    userId,
    token: this.createToken(userId, generateId()),
    ipAddress: metadata.ipAddress,
    userAgent: metadata.userAgent,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000, // 24 часа
    createdAt: Date.now()
  };

  const session = await sessionsRepo.create(sessionData);

  return {
    token: session.token,
    expiresAt: session.expiresAt
  };
}
```

## Безопасность

### Хэширование паролей

```javascript
// Используем bcrypt с солью
const passwordHash = await bcrypt.hash(password, 12);

// Проверка пароля
const isValid = await bcrypt.compare(password, passwordHash);
```

### Защита от брутфорса

```javascript
async checkLoginAttempts(email, ipAddress) {
  const attempts = await securityRepo.countFailedAttempts(
    email,
    ipAddress,
    Date.now() - 15 * 60 * 1000 // 15 минут
  );

  if (attempts > 5) {
    // Блокировка на 30 минут
    await securityRepo.blockLogin(email, 30 * 60 * 1000);
    throw new Error('Too many failed attempts. Try again later.');
  }
}
```

### Валидация email

```javascript
validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}
```

## Профили пользователей

### Структура профиля

```javascript
// profileData
{
  "personal": {
    "name": "Иван Иванов",
    "age": 30,
    "gender": "male",
    "location": "Москва"
  },
  "psychological": {
    "issues": ["anxiety", "stress", "insomnia"],
    "goals": ["stress_management", "better_sleep", "self_confidence"],
    "experience": "beginner", // beginner, intermediate, advanced
    "preferredTopics": ["relationships", "work", "health"]
  },
  "communication": {
    "preferredStyle": "supportive", // supportive, direct, analytical
    "responseLength": "medium", // short, medium, long
    "language": "ru"
  }
}

// preferences
{
  "ui": {
    "theme": "dark",
    "fontSize": "medium"
  },
  "notifications": {
    "email": true,
    "push": false,
    "reminders": true
  },
  "privacy": {
    "shareProgress": false,
    "analytics": true
  }
}
```

## UsersRepo — работа с базой данных

### Основные методы

```javascript
class UsersRepo {

  // Создание пользователя
  async create(userData) {
    const result = await db.insert(users).values(userData).returning();
    return result[0];
  }

  // Поиск по email
  async findByEmail(email) {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    return result[0] || null;
  }

  // Поиск по ID
  async findById(userId) {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return result[0] || null;
  }

  // Обновление последнего входа
  async updateLastLogin(userId) {
    await db
      .update(users)
      .set({
        lastLoginAt: Date.now(),
        updatedAt: Date.now()
      })
      .where(eq(users.id, userId));
  }

  // Активные пользователи
  async countActiveUsers(dateFrom = null) {
    let whereClause = and(
      eq(users.status, 'active'),
      eq(users.emailVerified, true)
    );

    if (dateFrom) {
      whereClause = and(whereClause, gte(users.createdAt, dateFrom));
    }

    const result = await db
      .select({ count: count() })
      .from(users)
      .where(whereClause);

    return result[0]?.count || 0;
  }
}
```

## Валидация данных

### Joi схемы

```javascript
// Регистрация
const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(128).required(),
  name: Joi.string().min(2).max(100).required(),
  acceptTerms: Joi.boolean().valid(true).required()
});

// Логин
const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

// Профиль
const profileSchema = Joi.object({
  profileData: Joi.object({
    personal: Joi.object({
      name: Joi.string().min(2).max(100),
      age: Joi.number().integer().min(13).max(120),
      gender: Joi.string().valid('male', 'female', 'other'),
      location: Joi.string().max(100)
    }),
    psychological: Joi.object({
      issues: Joi.array().items(Joi.string()),
      goals: Joi.array().items(Joi.string()),
      experience: Joi.string().valid('beginner', 'intermediate', 'advanced'),
      preferredTopics: Joi.array().items(Joi.string())
    }),
    communication: Joi.object({
      preferredStyle: Joi.string().valid('supportive', 'direct', 'analytical'),
      responseLength: Joi.string().valid('short', 'medium', 'long'),
      language: Joi.string().valid('ru', 'en')
    })
  }),
  preferences: Joi.object({
    ui: Joi.object({
      theme: Joi.string().valid('light', 'dark'),
      fontSize: Joi.string().valid('small', 'medium', 'large')
    }),
    notifications: Joi.object({
      email: Joi.boolean(),
      push: Joi.boolean(),
      reminders: Joi.boolean()
    }),
    privacy: Joi.object({
      shareProgress: Joi.boolean(),
      analytics: Joi.boolean()
    })
  })
});
```

## Email верификация

### Отправка подтверждения

```javascript
async sendVerificationEmail(userId) {
  const user = await usersRepo.findById(userId);
  const token = generateSecureToken();

  // Сохранение токена
  await usersRepo.setVerificationToken(userId, token);

  // Отправка email
  const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;

  await emailService.sendEmail({
    to: user.email,
    subject: 'Подтвердите ваш email',
    template: 'email-verification',
    data: {
      name: user.name,
      verificationUrl
    }
  });
}
```

### Подтверждение email

```javascript
async verifyEmail(token) {
  const userId = await usersRepo.findByVerificationToken(token);

  if (!userId) {
    throw new Error('Invalid verification token');
  }

  await usersRepo.verifyEmail(userId);
  await usersRepo.clearVerificationToken(userId);

  return { userId };
}
```

## Сброс пароля

### Запрос сброса

```javascript
async requestPasswordReset(email) {
  const user = await usersRepo.findByEmail(email);

  if (!user) {
    // Не раскрываем существование пользователя
    return { success: true };
  }

  const token = generateSecureToken();
  const expiresAt = Date.now() + 60 * 60 * 1000; // 1 час

  await usersRepo.setPasswordResetToken(user.id, token, expiresAt);

  const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;

  await emailService.sendEmail({
    to: user.email,
    subject: 'Сброс пароля',
    template: 'password-reset',
    data: {
      name: user.name,
      resetUrl,
      expiresIn: '1 час'
    }
  });

  return { success: true };
}
```

### Сброс пароля

```javascript
async resetPassword(token, newPassword) {
  const userId = await usersRepo.findByPasswordResetToken(token);

  if (!userId) {
    throw new Error('Invalid reset token');
  }

  // Проверка срока действия токена
  const tokenData = await usersRepo.getPasswordResetTokenData(token);
  if (Date.now() > tokenData.expiresAt) {
    throw new Error('Reset token expired');
  }

  // Валидация нового пароля
  this.validatePassword(newPassword);

  // Хэширование и обновление
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await usersRepo.updatePassword(userId, passwordHash);

  // Очистка токена
  await usersRepo.clearPasswordResetToken(userId);

  // Логирование
  logger.structuredLog('info', 'users', 'Password reset', null, {
    userId
  });

  return { success: true };
}
```

## Мониторинг и аналитика

### Метрики пользователей

```javascript
// Регистрации
metrics.incrementCounter('users_registered');
metrics.recordGauge('total_users', await usersRepo.countAll());

// Активность
metrics.incrementCounter('users_logged_in');
metrics.recordGauge('active_users_24h', await usersRepo.countActiveLast24h());

// Профили
metrics.incrementCounter('profiles_updated');
```

### Аудит действий

```javascript
// Логирование чувствительных операций
logger.structuredLog('security', 'users', 'Password changed', null, {
  userId,
  ipAddress: req.ip,
  userAgent: req.headers['user-agent']
});

logger.structuredLog('security', 'users', 'Email verified', null, {
  userId,
  email: user.email
});
```

## Тестирование

### Unit тесты

```javascript
describe('UsersService', () => {
  test('should register user successfully', async () => {
    const userData = {
      email: 'test@example.com',
      password: 'password123',
      name: 'Test User'
    };

    const result = await usersService.register(
      userData.email,
      userData.password,
      userData.name
    );

    expect(result.user.email).toBe(userData.email);
    expect(result.session.token).toBeDefined();
  });

  test('should reject duplicate email', async () => {
    // Создание первого пользователя
    await usersService.register('test@example.com', 'pass123', 'User 1');

    // Попытка создать второго с тем же email
    await expect(usersService.register('test@example.com', 'pass456', 'User 2'))
      .rejects.toThrow('already exists');
  });

  test('should login user with correct credentials', async () => {
    // Регистрация
    await usersService.register('test@example.com', 'password123', 'Test User');

    // Вход
    const result = await usersService.login('test@example.com', 'password123');

    expect(result.user.email).toBe('test@example.com');
    expect(result.session.token).toBeDefined();
  });
});
```

### Integration тесты

```javascript
describe('User Authentication Flow', () => {
  test('complete registration and login', async ({ request }) => {
    // Регистрация
    const registerResponse = await request.post('/api/auth/register', {
      data: {
        email: 'test@example.com',
        password: 'password123',
        name: 'Test User',
        acceptTerms: true
      }
    });

    expect(registerResponse.status).toBe(200);
    const { user, session } = registerResponse.data;

    // Проверка сессии
    const sessionResponse = await request.get('/api/auth/session', {
      headers: { Authorization: `Bearer ${session.token}` }
    });

    expect(sessionResponse.data.user.id).toBe(user.id);

    // Выход (если есть endpoint)
    // const logoutResponse = await request.post('/api/auth/logout', {
    //   headers: { Authorization: `Bearer ${session.token}` }
    // });

    // Проверка что сессия истекла
    // const expiredSessionResponse = await request.get('/api/auth/session', {
    //   headers: { Authorization: `Bearer ${session.token}` }
    // });
    // expect(expiredSessionResponse.status).toBe(401);
  });
});
```

Этот модуль обеспечивает комплексное управление пользователями с акцентом на безопасность, удобство использования и масштабируемость.