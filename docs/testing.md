# 🧪 Тестовая Стратегия: Пирамида Тестирования

## 📊 Пирамида Тестирования для Windexs-Психолог

### **Обзор Архитектуры**
- **Frontend:** React SPA (Vite + TypeScript)
- **Backend:** Node.js/Express API (TypeScript/JavaScript)
- **Database:** SQLite с Drizzle ORM
- **External:** OpenAI API, YooKassa API

### **Принципы Тестирования**
- ✅ **Быстрый фидбек** - unit тесты за секунды, integration за минуты
- ✅ **Изоляция** - тесты не зависят друг от друга, нет shared state
- ✅ **Realistic** - интеграционные тесты используют реальную БД и HTTP
- ✅ **Maintainable** - фабрики данных, моки, четкая структура
- ✅ **CI-first** - все тесты запускаются в pipeline

---

## 🏗️ Пирамида Тестирования

```
          ┌─────────────────┐  Мало тестов
          │   E2E Tests     │  Дорогие
          │  (Playwright)   │  Медленные
          ├─────────────────┤
          │ Integration     │  Средне
          │   (Supertest)   │  Реалистичные
          ├─────────────────┤
          │   Unit Tests    │  Много тестов
          │   (Jest)        │  Быстрые
          └─────────────────┘  Дешевые
```

### **1. Unit Tests (Быстрые, Изолированные)**
**Цель:** Тестировать бизнес-логику без внешних зависимостей

**Что тестируем:**
- **Backend Services:** wallet, payments, chat, audio - business rules
- **Frontend Utils:** api.ts, validation, helpers
- **Components:** UI logic без DOM/network

**Инструменты:**
- **Backend:** Jest + sinon для моков
- **Frontend:** Vitest + React Testing Library

**Примеры:**
```javascript
// Backend: wallet.service.test.js
describe('WalletService.debit', () => {
  it('should throw error when insufficient funds', async () => {
    // Мокаем repo, тестируем только бизнес-логику
  });
});
```

**Метрики успеха:**
- ✅ >80% code coverage
- ✅ Выполняются за <10 секунд
- ✅ Нет HTTP calls, DB queries, file I/O

### **2. Integration Tests (Реалистичные, Изолированные)**
**Цель:** Тестировать API endpoints с реальной БД и HTTP

**Что тестируем:**
- **API Endpoints:** `/api/wallet/*`, `/api/payments/*`, `/api/chat/*`, `/api/audio/*`
- **Database Operations:** CRUD, transactions, constraints
- **External Integrations:** Webhook processing, file uploads

**Инструменты:**
- **Backend:** Supertest + Jest
- **Database:** Test SQLite (memory или temp file)
- **Migrations:** Apply before each test suite

**Примеры:**
```javascript
// Integration: wallet.api.test.js
describe('POST /api/wallet/debit', () => {
  it('should handle insufficient funds', async () => {
    // Реальный HTTP request + реальная SQLite
    const response = await request(app)
      .post('/api/wallet/debit')
      .send({ userId: 'test', amount: 1000 });
    expect(response.status).toBe(402);
  });
});
```

**Метрики успеха:**
- ✅ Все API endpoints покрыты
- ✅ Тестовая БД создается/уничтожается за тест
- ✅ Выполняются за <5 минут

### **3. E2E Tests (End-to-End, Полные Сценарии)**
**Цель:** Тестировать пользовательские сценарии в браузере

**Что тестируем:**
- **User Journeys:** Регистрация → Чат → Платеж → Аудио
- **Cross-device:** Desktop vs Mobile viewport
- **Offline/PWA:** Кэширование, оффлайн UX

**Инструменты:**
- **Browser Automation:** Playwright
- **Test Server:** Express + test SQLite
- **Frontend:** Production build или dev server

**Примеры:**
```typescript
// E2E: chat.spec.ts
test('user can send message and receive AI response', async ({ page }) => {
  await page.goto('/chat');
  await page.fill('[data-testid="message-input"]', 'Hello');
  await page.click('[data-testid="send-button"]');
  await expect(page.locator('[data-testid="ai-response"]')).toBeVisible();
});
```

**Метрики успеха:**
- ✅ 5 ключевых пользовательских сценариев
- ✅ Проходят на desktop + mobile
- ✅ Выполняются за <15 минут

---

## 🎯 Что Тестируем на Каждом Уровне

### **Business Logic (Unit + Integration)**
- ✅ **Wallet:** Debit/credit, balance validation, idempotency
- ✅ **Payments:** Webhook processing, YooKassa integration, status updates
- ✅ **Chat:** Message persistence, context assembly, LLM calls
- ✅ **Audio:** STT/TTS processing, file validation, session management

### **API Contracts (Integration + E2E)**
- ✅ **Request/Response:** JSON schema validation, error codes
- ✅ **Authentication:** JWT validation, session management
- ✅ **Validation:** Joi schemas, input sanitization
- ✅ **Rate Limiting:** Request throttling, abuse prevention

### **Database (Integration)**
- ✅ **CRUD Operations:** Insert/update/delete/query
- ✅ **Transactions:** Atomicity, rollback on errors
- ✅ **Constraints:** Foreign keys, unique indexes
- ✅ **Migrations:** Schema changes, data integrity

### **Frontend (Unit + E2E)**
- ✅ **Components:** Rendering, state management, user interactions
- ✅ **API Client:** Request/response handling, error states
- ✅ **Navigation:** Routing, mobile/desktop layouts
- ✅ **Offline:** Cache, network status, graceful degradation

### **Cross-cutting Concerns (All Levels)**
- ✅ **Security:** Input validation, XSS prevention, secure headers
- ✅ **Performance:** Response times, memory usage, database queries
- ✅ **Accessibility:** Keyboard navigation, screen readers, contrast
- ✅ **Error Handling:** Graceful failures, user feedback

---

## 🏃‍♂️ Запуск Тестов

### **Локально**
```bash
# Unit tests
npm run test:unit

# Integration tests
npm run test:integration

# E2E tests
npm run test:e2e

# All tests
npm test
```

### **CI/CD**
```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Lint
        run: npm run lint

      - name: Type check
        run: npm run type-check

      - name: Unit tests
        run: npm run test:unit

      - name: Integration tests
        run: npm run test:integration

      - name: Build
        run: npm run build

      - name: E2E tests
        run: npm run test:e2e
```

---

## 📈 Метрики Качества

### **Coverage Goals**
- **Unit Tests:** >80% lines, >70% branches
- **Integration Tests:** All critical API endpoints
- **E2E Tests:** All critical user journeys

### **Performance Goals**
- **Unit Tests:** <10 seconds
- **Integration Tests:** <5 minutes
- **E2E Tests:** <15 minutes
- **CI Pipeline:** <30 minutes total

### **Reliability Goals**
- **Flaky Tests:** <1% failure rate
- **False Positives:** 0 (tests should fail only on real issues)
- **Maintenance:** <30 minutes to fix/update broken tests

---

## 🔧 Test Infrastructure

### **Test Database**
```javascript
// server/tests/helpers/testDb.js
const Database = require('better-sqlite3');
const { drizzle } = require('drizzle-orm/better-sqlite3');
const path = require('path');

function createTestDb() {
  const dbPath = path.join(__dirname, `../../tmp/test-${Date.now()}.db`);
  const sqlite = new Database(dbPath);
  const db = drizzle(sqlite);

  // Apply migrations...

  return { db, sqlite, cleanup: () => sqlite.close() };
}
```

### **Factories & Fixtures**
```javascript
// server/tests/helpers/factories.js
function createUser(overrides = {}) {
  return {
    id: `user_${Math.random()}`,
    email: `test${Math.random()}@example.com`,
    name: 'Test User',
    ...overrides
  };
}

function createWallet(userId, balance = 1000) {
  return {
    id: `wallet_${Math.random()}`,
    userId,
    balance,
    createdAt: Date.now()
  };
}
```

### **Mocks**
```javascript
// OpenAI mock
jest.mock('openai', () => ({
  OpenAI: jest.fn().mockImplementation(() => ({
    audio: {
      transcriptions: {
        create: jest.fn().mockResolvedValue({ text: 'Mock transcription' })
      },
      speech: {
        create: jest.fn().mockResolvedValue(new ArrayBuffer(1024))
      }
    },
    chat: {
      completions: {
        create: jest.fn().mockResolvedValue({
          choices: [{ message: { content: 'Mock AI response' } }]
        })
      }
    }
  }))
}));
```

---

## 🚨 Quality Gates

### **PR Requirements**
- ✅ All unit tests pass
- ✅ All integration tests pass
- ✅ Code coverage >80%
- ✅ No linting errors
- ✅ TypeScript compilation successful

### **Release Requirements**
- ✅ All E2E tests pass
- ✅ Performance benchmarks met
- ✅ Security scan passed
- ✅ Manual QA checklist completed

### **Monitoring**
- **Test Flakiness:** Alert if >5% tests fail intermittently
- **Coverage Drop:** Alert if coverage drops >5%
- **Performance Regression:** Alert if test duration increases >50%

---

## 📚 Best Practices

### **Test Naming**
```javascript
// Good: describes behavior
describe('WalletService.debit', () => {
  it('should reduce balance when sufficient funds', () => {
    // ...
  });

  it('should throw error when insufficient funds', () => {
    // ...
  });
});
```

### **Test Isolation**
```javascript
// Each test gets fresh data
beforeEach(async () => {
  await cleanupDatabase();
  await setupTestData();
});
```

### **Test Data Management**
```javascript
// Use factories, not hardcoded data
const user = await createUser({ name: 'John Doe' });
const wallet = await createWallet(user.id, 1000);
```

### **Async Testing**
```javascript
// Always await async operations
it('should handle async operations', async () => {
  const result = await service.doSomething();
  expect(result).toBeDefined();
});
```

---

## 🎯 Success Criteria

### **Functional Coverage**
- ✅ All critical user journeys tested (E2E)
- ✅ All API endpoints tested (Integration)
- ✅ All business logic tested (Unit)

### **Non-functional Coverage**
- ✅ Performance requirements tested
- ✅ Security requirements tested
- ✅ Accessibility requirements tested
- ✅ Cross-browser/device compatibility tested

### **Maintainability**
- ✅ Tests are easy to write and understand
- ✅ Test failures provide clear feedback
- ✅ Test suite runs reliably in CI
- ✅ Test coverage is monitored and maintained
