const { db } = require('../../db');
const { voiceSessions } = require('../../db/schema');
const { eq, and, desc, lt, gt } = require('drizzle-orm');

class VoiceSessionsRepo {
  /**
   * Создать новую voice-сессию
   */
  async create(sessionData) {
    const sql = `
      INSERT INTO voice_sessions (
        id, user_id, external_session_id, agent_id, ws_url, token,
        expires_at, status, started_at, ended_at, metadata, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      sessionData.id,
      sessionData.userId,
      sessionData.externalSessionId || null,
      sessionData.agentId,
      sessionData.wsUrl,
      sessionData.token,
      sessionData.expiresAt,
      sessionData.status,
      sessionData.startedAt,
      sessionData.endedAt || null,
      sessionData.metadata || null,
      sessionData.createdAt,
      sessionData.updatedAt
    ];

    await db.run(sql, values);

    return sessionData;
  }

  /**
   * Найти сессию по ID
   */
  async findById(sessionId) {
    const [session] = await db
      .select()
      .from(voiceSessions)
      .where(eq(voiceSessions.id, sessionId))
      .limit(1);

    return session || null;
  }

  /**
   * Найти сессию по externalSessionId
   */
  async findByExternalId(externalSessionId) {
    const [session] = await db
      .select()
      .from(voiceSessions)
      .where(eq(voiceSessions.externalSessionId, externalSessionId))
      .limit(1);

    return session || null;
  }

  /**
   * Найти активные сессии пользователя
   */
  async findActiveByUserId(userId) {
    return await db
      .select()
      .from(voiceSessions)
      .where(
        and(
          eq(voiceSessions.userId, userId),
          eq(voiceSessions.status, 'active'),
          gt(voiceSessions.expiresAt, new Date())
        )
      );
  }

  /**
   * Обновить статус сессии
   */
  async updateStatus(sessionId, status, metadata = null) {
    const updateData = {
      status,
      updatedAt: new Date(),
    };

    if (metadata) {
      updateData.metadata = metadata;
    }

    const [session] = await db
      .update(voiceSessions)
      .set(updateData)
      .where(eq(voiceSessions.id, sessionId))
      .returning();

    return session || null;
  }

  /**
   * Найти сессию по ID для пользователя
   */
  async findByIdForUser(id, userId) {
    const rows = await db
      .select()
      .from(voiceSessions)
      .where(and(eq(voiceSessions.id, id), eq(voiceSessions.userId, userId)))
      .limit(1);

    return rows[0] || null;
  }

  /**
   * Завершить сессию с summary и endReason
   */
  async endSession(id, userId, { status, endedAt, updatedAt, summary, endReason }) {
    await db
      .update(voiceSessions)
      .set({ status, endedAt, updatedAt, summary, endReason })
      .where(and(eq(voiceSessions.id, id), eq(voiceSessions.userId, userId)));
  }

  /**
   * Удалить истекшие сессии
   */
  async deleteExpired() {
    return await db
      .delete(voiceSessions)
      .where(lt(voiceSessions.expiresAt, new Date()));
  }

  /**
   * Получить сессии пользователя с пагинацией
   */
  async findByUserId(userId, limit = 20, offset = 0) {
    return await db
      .select()
      .from(voiceSessions)
      .where(eq(voiceSessions.userId, userId))
      .orderBy(desc(voiceSessions.createdAt))
      .limit(limit)
      .offset(offset);
  }
}

module.exports = new VoiceSessionsRepo();