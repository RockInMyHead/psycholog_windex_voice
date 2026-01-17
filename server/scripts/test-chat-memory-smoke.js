#!/usr/bin/env node

/**
 * Смоук-тесты для чата и памяти (Шаг 8.7)
 */

const Database = require('better-sqlite3');
const path = require('path');

function createId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// Прямое подключение к БД для тестов
const dbPath = path.join(__dirname, '../data/app.db');
const sqlite = new Database(dbPath);

function createTestId() {
  return createId();
}

async function runSmokeTests() {
  console.log('🚀 Запуск смоук-тестов чата и памяти...\n');

  const testUserId = createTestId();
  const testSessionId = createTestId();

  let testResults = {
    passed: 0,
    failed: 0,
    tests: []
  };

  function logResult(testName, success, details = '') {
    const status = success ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} ${testName}`);
    if (details) console.log(`   ${details}`);

    testResults.tests.push({ name: testName, success, details });
    if (success) {
      testResults.passed++;
    } else {
      testResults.failed++;
    }
  }

  try {
    // Создаем тестового пользователя
    const insertUserStmt = sqlite.prepare(`
      INSERT INTO users (id, name, email, password_hash, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertUserStmt.run(
      testUserId,
      'Test Chat User',
      `testchat${Date.now()}@example.com`,
      'hash',
      Date.now(),
      Date.now()
    );

    // Тест 1: Создание сессии чата
    console.log('📝 Тест 1: Создание сессии чата');
    try {
      const insertSessionStmt = sqlite.prepare(`
        INSERT INTO chat_sessions (id, user_id, started_at, created_at, message_count)
        VALUES (?, ?, ?, ?, ?)
      `);
      insertSessionStmt.run(testSessionId, testUserId, Date.now(), Date.now(), 0);

      const session = sqlite.prepare('SELECT * FROM chat_sessions WHERE id = ?').get(testSessionId);
      if (session && session.user_id === testUserId && session.message_count === 0) {
        logResult('Создание сессии чата', true);
      } else {
        logResult('Создание сессии чата', false, `Ожидалось: user_id=${testUserId}, message_count=0`);
      }
    } catch (error) {
      logResult('Создание сессии чата', false, `Ошибка: ${error.message}`);
    }

    // Тест 2: Атомарная вставка сообщений
    console.log('\n💬 Тест 2: Атомарная вставка сообщений');
    try {
      const messageId1 = createTestId();
      const messageId2 = createTestId();

      // Вставляем два сообщения в транзакции
      const transaction = sqlite.transaction(() => {
        // Первое сообщение
        sqlite.prepare(`
          INSERT INTO chat_messages (id, session_id, user_id, content, role, timestamp)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(messageId1, testSessionId, testUserId, 'Hello', 'user', Date.now());

        // Обновляем счетчик
        sqlite.prepare(`
          UPDATE chat_sessions SET message_count = message_count + 1 WHERE id = ?
        `).run(testSessionId);

        // Второе сообщение
        sqlite.prepare(`
          INSERT INTO chat_messages (id, session_id, user_id, content, role, timestamp)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(messageId2, testSessionId, testUserId, 'Hi there!', 'assistant', Date.now());

        // Обновляем счетчик еще раз
        sqlite.prepare(`
          UPDATE chat_sessions SET message_count = message_count + 1 WHERE id = ?
        `).run(testSessionId);
      });

      transaction();

      // Проверяем результаты
      const session = sqlite.prepare('SELECT * FROM chat_sessions WHERE id = ?').get(testSessionId);
      const messages = sqlite.prepare('SELECT * FROM chat_messages WHERE session_id = ? ORDER BY timestamp').all(testSessionId);

      if (session.message_count === 2 && messages.length === 2) {
        logResult('Атомарная вставка сообщений', true);
      } else {
        logResult('Атомарная вставка сообщений', false, `Ожидалось: message_count=2, messages=2. Получено: message_count=${session.message_count}, messages=${messages.length}`);
      }
    } catch (error) {
      logResult('Атомарная вставка сообщений', false, `Ошибка: ${error.message}`);
    }

    // Тест 3: Память - вставка и получение
    console.log('\n🧠 Тест 3: Работа с памятью');
    try {
      const memoryId = createTestId();
      const testContent = 'Test memory content for chat';

      // Вставляем память
      sqlite.prepare(`
        INSERT INTO user_memories (id, user_id, type, content, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(memoryId, testUserId, 'chat', testContent, Date.now());

      // Получаем память
      const memory = sqlite.prepare(`
        SELECT * FROM user_memories WHERE user_id = ? AND type = ?
      `).get(testUserId, 'chat');

      if (memory && memory.content === testContent && memory.type === 'chat') {
        logResult('Вставка и получение памяти', true);
      } else {
        logResult('Вставка и получение памяти', false, `Ожидалось: content="${testContent}", type="chat"`);
      }
    } catch (error) {
      logResult('Вставка и получение памяти', false, `Ошибка: ${error.message}`);
    }

    // Тест 4: Память - append (дописывание)
    console.log('\n📝 Тест 4: Append к памяти');
    try {
      const additionalContent = '\nAdditional memory content';

      // Дописываем к памяти
      const currentMemory = sqlite.prepare(`
        SELECT * FROM user_memories WHERE user_id = ? AND type = ?
      `).get(testUserId, 'chat');

      const newContent = currentMemory.content + additionalContent;

      sqlite.prepare(`
        UPDATE user_memories SET content = ?, updated_at = ? WHERE user_id = ? AND type = ?
      `).run(newContent, Date.now(), testUserId, 'chat');

      // Проверяем результат
      const updatedMemory = sqlite.prepare(`
        SELECT * FROM user_memories WHERE user_id = ? AND type = ?
      `).get(testUserId, 'chat');

      if (updatedMemory.content === newContent) {
        logResult('Append к памяти', true);
      } else {
        logResult('Append к памяти', false, `Ожидалось: "${newContent}". Получено: "${updatedMemory.content}"`);
      }
    } catch (error) {
      logResult('Append к памяти', false, `Ошибка: ${error.message}`);
    }

    // Тест 5: Очистка памяти
    console.log('\n🗑️ Тест 5: Очистка памяти');
    try {
      sqlite.prepare(`
        UPDATE user_memories SET content = '', updated_at = ? WHERE user_id = ? AND type = ?
      `).run(Date.now(), testUserId, 'chat');

      const clearedMemory = sqlite.prepare(`
        SELECT * FROM user_memories WHERE user_id = ? AND type = ?
      `).get(testUserId, 'chat');

      if (clearedMemory.content === '') {
        logResult('Очистка памяти', true);
      } else {
        logResult('Очистка памяти', false, `Ожидалось: пустая строка. Получено: "${clearedMemory.content}"`);
      }
    } catch (error) {
      logResult('Очистка памяти', false, `Ошибка: ${error.message}`);
    }

    // Тест 6: Уникальность памяти (user_id + type)
    console.log('\n🔑 Тест 6: Уникальность памяти');
    try {
      // Пытаемся вставить дубликат
      const duplicateInsert = sqlite.prepare(`
        INSERT INTO user_memories (id, user_id, type, content, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `);

      duplicateInsert.run(createTestId(), testUserId, 'chat', 'duplicate', Date.now());
      logResult('Уникальность памяти (дубликаты блокируются)', false, 'Ожидалось исключение UNIQUE constraint');
    } catch (error) {
      if (error.message.includes('UNIQUE constraint failed')) {
        logResult('Уникальность памяти (дубликаты блокируются)', true);
      } else {
        logResult('Уникальность памяти (дубликаты блокируются)', false, `Неожиданная ошибка: ${error.message}`);
      }
    }

  } catch (error) {
    console.error('❌ Критическая ошибка в тестах:', error);
  }

  // Итоги
  console.log('\n📊 Результаты смоук-тестов чата и памяти:');
  console.log(`✅ Пройдено: ${testResults.passed}`);
  console.log(`❌ Провалено: ${testResults.failed}`);

  if (testResults.failed === 0) {
    console.log('\n🎉 Все тесты чата и памяти пройдены!');
    process.exit(0);
  } else {
    console.log('\n⚠️ Есть проблемы, требующие исправления:');
    testResults.tests.filter(t => !t.success).forEach(test => {
      console.log(`- ${test.name}: ${test.details}`);
    });
    process.exit(1);
  }
}

// Запуск тестов
if (require.main === module) {
  runSmokeTests().catch(error => {
    console.error('💥 Критическая ошибка:', error);
    process.exit(1);
  });
}

module.exports = { runSmokeTests };
