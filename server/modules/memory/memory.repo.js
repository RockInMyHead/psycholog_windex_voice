const { db, createId } = require('../../db');
const { eq, and } = require('drizzle-orm');

// Import memory schema from centralized schema location
const { userMemories } = require('../../db/schema');

/**
 * Memory Repository - чистый доступ к данным памяти
 * Только CRUD операции, без бизнес-логики
 */
class MemoryRepository {
  /**
   * Получить память пользователя по типу
   */
  async getMemory(dbOrTx = db, userId, type) {
    const result = await dbOrTx.select()
      .from(userMemories)
      .where(and(
        eq(userMemories.userId, userId),
        eq(userMemories.type, type)
      ));

    return result[0] || null;
  }

  /**
   * Создать или обновить память
   */
  async upsertMemory(dbOrTx = db, userId, type, content) {
    const now = Date.now();
    const existing = await this.getMemory(dbOrTx, userId, type);

    if (existing) {
      // Обновляем существующую
      await dbOrTx.update(userMemories)
        .set({
          content,
          updatedAt: now
        })
        .where(and(
          eq(userMemories.userId, userId),
          eq(userMemories.type, type)
        ));
    } else {
      // Создаем новую
      const memoryId = createId();
      await dbOrTx.insert(userMemories).values({
        id: memoryId,
        userId,
        type,
        content,
        updatedAt: now
      });
    }

    return this.getMemory(dbOrTx, userId, type);
  }

  /**
   * Дописать к существующей памяти
   */
  async appendToMemory(dbOrTx = db, userId, type, additionalContent) {
    const existing = await this.getMemory(dbOrTx, userId, type);
    const currentContent = existing ? existing.content : '';
    const newContent = currentContent + '\n' + additionalContent;

    return await this.upsertMemory(dbOrTx, userId, type, newContent);
  }

  /**
   * Очистить память
   */
  async clearMemory(dbOrTx = db, userId, type) {
    await dbOrTx.update(userMemories)
      .set({
        content: '',
        updatedAt: Date.now()
      })
      .where(and(
        eq(userMemories.userId, userId),
        eq(userMemories.type, type)
      ));

    return this.getMemory(dbOrTx, userId, type);
  }

  /**
   * Удалить память полностью
   */
  async deleteMemory(dbOrTx = db, userId, type) {
    await dbOrTx.delete(userMemories)
      .where(and(
        eq(userMemories.userId, userId),
        eq(userMemories.type, type)
      ));

    return true;
  }
}

module.exports = new MemoryRepository();
