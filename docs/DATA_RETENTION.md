# Политика Ретеншна Данных

## Обзор

В целях обеспечения приватности пользователей и соблюдения требований законодательства, мы реализуем политику ограниченного хранения данных.

## Сроки Хранения

### Пользовательские Данные
- **Профили пользователей**: Без ограничений (необходимы для работы сервиса)
- **Настройки и предпочтения**: Без ограничений

### Конверсации и История
- **Chat сообщения**: 180 дней
- **Voice сессии метаданные**: 365 дней
- **Voice аудио файлы**: 30 дней (после обработки)
- **Память AI (memory)**: 90 дней

### Финансовые Данные
- **История платежей**: 7 лет (требования законодательства)
- **Баланс кошелька**: Без ограничений
- **Транзакции кошелька**: 3 года

### Системные Данные
- **Логи приложений**: 30 дней
- **Метрики производительности**: 90 дней
- **Webhook события**: 90 дней

## Автоматическая Очистка

### Регулярные Задачи
```javascript
// Ежедневная очистка (cron job)
- Удаление старых chat_messages (>180 дней)
- Удаление старых voice аудио файлов (>30 дней)

// Еженедельная очистка
- Удаление старых memory записей (>90 дней)
- Архивация старых логов

// Ежемесячная очистка
- Удаление старых webhook событий (>90 дней)
- Агрегация старых метрик
```

### Ручные Процедуры
```bash
# Ручная очистка для GDPR compliance
npm run data:cleanup -- --userId=12345

# Полная очистка тестовых данных
npm run data:cleanup:test
```

## Архивация

### Долгосрочное Хранение
- **Финансовые данные**: Хранятся в зашифрованном виде
- **Анонимизированные метрики**: Для аналитики
- **Архивные логи**: Сжатые и зашифрованные

### Формат Архивации
- **JSON** для структурированных данных
- **GZIP** для сжатия
- **AES-256** для шифрования

## Удаление по Запросу

### GDPR Right to Erasure
```javascript
// Полное удаление пользовательских данных
async function deleteUserData(userId) {
  // Удаление из всех таблиц
  await db.delete(schema.users).where(eq(schema.users.id, userId));
  await db.delete(schema.chatSessions).where(eq(schema.chatSessions.userId, userId));
  await db.delete(schema.audioCalls).where(eq(schema.audioCalls.userId, userId));
  await db.delete(schema.wallets).where(eq(schema.wallets.userId, userId));
  // ... остальные таблицы

  // Логирование факта удаления
  logger.info('User data deleted', { userId, timestamp: Date.now() });
}
```

## Мониторинг

### Метрики Ретеншна
- **Размер базы данных** по таблицам
- **Количество записей** старше порогов
- **Скорость роста** данных
- **Эффективность очистки**

### Алерты
- ⚠️ **Размер БД > 80%** диска
- 🚨 **Неудачная очистка** данных
- 📊 **Рост данных** превышает прогноз

## Безопасность

### Шифрование
- **В покое**: AES-256 для чувствительных данных
- **В транзите**: TLS 1.3 для всех соединений
- **Ключи**: Ротация ежегодно

### Аудит
- **Логирование**: Все операции с данными
- **Отчеты**: Ежемесячный аудит соответствия
- **Мониторинг**: Real-time alerts на подозрительную активность

## Исключения

### Данные Не Подлежащие Удалению
- **Юридические требования**: Данные для compliance
- **Активные сессии**: Данные текущих разговоров
- **Финансовые обязательства**: Незавершенные транзакции

### Восстановление
- **Backup retention**: 30 дней для восстановления
- **Point-in-time recovery**: Возможность восстановления на любую дату

---

## Реализация

### Database Schema
```sql
-- Добавление индексов для эффективной очистки
CREATE INDEX idx_chat_messages_created_at ON chat_messages(created_at);
CREATE INDEX idx_audio_calls_created_at ON audio_calls(created_at);
CREATE INDEX idx_memory_updated_at ON user_memories(updated_at);
```

### Cleanup Scripts
```javascript
// server/scripts/cleanup-data.js
async function cleanupOldData() {
  const now = Date.now();
  const retentionPeriods = {
    chatMessages: 180 * 24 * 60 * 60 * 1000,    // 180 days
    voiceAudio: 30 * 24 * 60 * 60 * 1000,      // 30 days
    memory: 90 * 24 * 60 * 60 * 1000,          // 90 days
  };

  // Cleanup chat messages
  await db.delete(schema.chatMessages)
    .where(lt(schema.chatMessages.timestamp, now - retentionPeriods.chatMessages));

  // Cleanup old voice sessions
  await db.delete(schema.audioCalls)
    .where(lt(schema.audioCalls.createdAt, now - retentionPeriods.voiceAudio));

  // Cleanup old memory
  await db.delete(schema.userMemories)
    .where(lt(schema.userMemories.updatedAt, now - retentionPeriods.memory));
}
```

---

*Последнее обновление: $(date)*
