const memoryRepo = require('./memory.repo');
const { withTransaction, db } = require('../../db');
const { ErrorCodes } = require('../../utils/errors');

/**
 * Memory Service - бизнес-логика памяти
 * Управление памятью пользователей
 */
class MemoryService {
  /**
   * Получить память пользователя
   */
  async getMemory(userId, type) {
    const memory = await memoryRepo.getMemory(db, userId, type);
    return {
      userId,
      type,
      content: memory ? memory.content : '',
      updatedAt: memory ? memory.updatedAt : null
    };
  }

  /**
   * Дописать к памяти (с разделителем)
   */
  async appendToMemory(userId, type, content) {
    if (!content || content.trim().length === 0) {
      throw ErrorCodes.INVALID_MEMORY_CONTENT();
    }

    // Ограничиваем размер памяти (например, последние 20KB)
    const MAX_MEMORY_SIZE = 20 * 1024; // 20KB

    return await withTransaction(async (tx) => {
      const currentMemory = await memoryRepo.getMemory(tx, userId, type);
      const currentContent = currentMemory ? currentMemory.content : '';

      let newContent = currentContent;
      if (currentContent.length > 0) {
        newContent += '\n' + content.trim();
      } else {
        newContent = content.trim();
      }

      // Если размер превышает лимит, обрезаем начало
      if (newContent.length > MAX_MEMORY_SIZE) {
        const truncatedContent = newContent.slice(-MAX_MEMORY_SIZE);
        // Ищем начало последней полной строки
        const firstNewlineIndex = truncatedContent.indexOf('\n');
        newContent = firstNewlineIndex > 0 ? truncatedContent.slice(firstNewlineIndex + 1) : truncatedContent;
      }

      return await memoryRepo.upsertMemory(tx, userId, type, newContent);
    });
  }

  /**
   * Очистить память
   */
  async clearMemory(userId, type) {
    return await memoryRepo.clearMemory(db, userId, type);
  }

  /**
   * Удалить память полностью
   */
  async deleteMemory(userId, type) {
    return await memoryRepo.deleteMemory(db, userId, type);
  }

  /**
   * Получить память для контекста LLM (с ограничением размера)
   */
  async getMemoryForContext(userId, type, maxLength = 10000) {
    const memory = await memoryRepo.getMemory(db, userId, type);
    if (!memory || !memory.content) {
      return '';
    }

    // Ограничиваем размер для контекста
    if (memory.content.length <= maxLength) {
      return memory.content;
    }

    // Возвращаем последние maxLength символов
    return memory.content.slice(-maxLength);
  }
}

module.exports = new MemoryService();
