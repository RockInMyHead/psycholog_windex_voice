const { db, createId } = require('../../db');
const { eq, desc, sql } = require('drizzle-orm');

// Import chat schema from centralized schema location
const { chatSessions, chatMessages } = require('../../db/schema');

/**
 * Chat Repository - чистый доступ к данным чата
 * Только CRUD операции, без бизнес-логики
 */
class ChatRepository {
  /**
   * Создать новую сессию чата
   */
  async createSession(dbOrTx = db, sessionData) {
    const now = Date.now();
    const sessionId = createId();

    const data = {
      id: sessionId,
      userId: sessionData.userId,
      title: sessionData.title,
      startedAt: now,
      createdAt: now,
      messageCount: 0,
    };

    await dbOrTx.insert(chatSessions).values(data);
    return this.getSessionById(dbOrTx, sessionId);
  }

  /**
   * Получить сессию по ID
   */
  async getSessionById(dbOrTx = db, sessionId) {
    const result = await dbOrTx.select()
      .from(chatSessions)
      .where(eq(chatSessions.id, sessionId));

    return result[0] || null;
  }

  /**
   * Завершить сессию
   */
  async endSession(dbOrTx = db, sessionId) {
    const now = Date.now();
    await dbOrTx.update(chatSessions)
      .set({ endedAt: now })
      .where(eq(chatSessions.id, sessionId));

    return this.getSessionById(dbOrTx, sessionId);
  }

  /**
   * Вставить сообщение
   */
  async insertMessage(dbOrTx = db, messageData) {
    const messageId = createId();
    const now = Date.now();

    await dbOrTx.insert(chatMessages).values({
      id: messageId,
      sessionId: messageData.sessionId,
      userId: messageData.userId,
      content: messageData.content,
      role: messageData.role,
      timestamp: now,
    });

    return messageId;
  }

  /**
   * Инкрементировать счетчик сообщений в сессии
   */
  async incrementMessageCount(dbOrTx = db, sessionId) {
    await dbOrTx.update(chatSessions)
      .set({ messageCount: sql`${chatSessions.messageCount} + 1` })
      .where(eq(chatSessions.id, sessionId));
  }

  /**
   * Получить сообщения сессии
   */
  async getSessionMessages(dbOrTx = db, sessionId, limit = 50) {
    return dbOrTx.select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
      .orderBy(chatMessages.timestamp)
      .limit(limit);
  }

  /**
   * Получить сессии пользователя
   */
  async getUserSessions(dbOrTx = db, userId, limit = 20, offset = 0) {
    const result = await dbOrTx.select()
      .from(chatSessions)
      .where(eq(chatSessions.userId, userId))
      .orderBy(desc(chatSessions.createdAt))
      .limit(limit)
      .offset(offset);

    return result.map(session => ({
      ...session,
      startedAt: new Date(session.startedAt),
      endedAt: session.endedAt ? new Date(session.endedAt) : null,
      createdAt: new Date(session.createdAt),
    }));
  }
}

module.exports = new ChatRepository();
