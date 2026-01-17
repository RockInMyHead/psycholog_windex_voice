const { db, createId } = require('../../db');
// Импортируем схему напрямую
const { audioCalls } = require('../../db/schema/audioCalls');
const { eq, desc } = require('drizzle-orm');

class AudioCallsRepository {
  /**
   * Создать новый аудио звонок
   */
  async insert(callData) {
    const callId = callData.id || createId();
    const now = Date.now();

    const newCall = {
      id: callId,
      userId: callData.userId,
      startedAt: now,
      createdAt: now,
      duration: 0,
      status: callData.status || 'active',
      notes: callData.notes || null,
      endedAt: null
    };

    await db.insert(audioCalls).values(newCall);
    return newCall;
  }

  /**
   * Завершить звонок
   */
  async updateEnd(callId, duration, notes = null) {
    const now = Date.now();

    await db.update(audioCalls)
      .set({
        endedAt: now,
        duration,
        status: 'completed',
        notes
      })
      .where(eq(audioCalls.id, callId));

    return this.selectById(callId);
  }

  /**
   * Получить звонок по ID
   */
  async selectById(callId) {
    const result = await db.select().from(audioCalls).where(eq(audioCalls.id, callId));
    return result.length > 0 ? result[0] : null;
  }

  /**
   * Получить звонки пользователя
   */
  async selectByUserId(userId, limit = 20, offset = 0) {
    const result = await db.select()
      .from(audioCalls)
      .where(eq(audioCalls.userId, userId))
      .orderBy(desc(audioCalls.createdAt))
      .limit(limit)
      .offset(offset);

    return result;
  }

  /**
   * Обновить статус звонка
   */
  async updateStatus(callId, status, notes = null) {
    await db.update(audioCalls)
      .set({
        status,
        notes
      })
      .where(eq(audioCalls.id, callId));

    return this.selectById(callId);
  }
}

module.exports = new AudioCallsRepository();
