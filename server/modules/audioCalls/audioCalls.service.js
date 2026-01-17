const audioCallsRepo = require('./audioCalls.repo');
const { ErrorCodes } = require('../../utils/errors');
const { withTransaction } = require('../../db');
const logger = require('../../logger');

class AudioCallsService {
  /**
   * Создать новый аудио звонок
   */
  async createAudioCall(userId, notes = null) {
    try {
      const callData = {
        userId,
        status: 'active',
        notes
      };

      const call = await audioCallsRepo.insert(callData);

      logger.structuredLog('info', 'audio-calls', 'Audio call created', null, {
        callId: call.id,
        userId: call.userId,
        action: 'call_created'
      });

      return {
        id: call.id,
        userId: call.userId,
        startedAt: new Date(call.startedAt),
        status: call.status,
        notes: call.notes
      };
    } catch (error) {
      logger.structuredLog('error', 'audio-calls', 'Failed to create audio call', null, {
        userId,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Завершить звонок
   */
  async endAudioCall(callId, duration, notes = null) {
    try {
      // Проверяем, что duration не отрицательный
      if (duration < 0) {
        throw new Error('Duration cannot be negative');
      }

      const call = await audioCallsRepo.updateEnd(callId, duration, notes);

      if (!call) {
        throw new Error('Audio call not found');
      }

      logger.structuredLog('info', 'audio-calls', 'Audio call ended', null, {
        callId,
        userId: call.userId,
        duration,
        action: 'call_ended'
      });

      return {
        id: call.id,
        userId: call.userId,
        startedAt: new Date(call.startedAt),
        endedAt: new Date(call.endedAt),
        duration: call.duration,
        status: call.status,
        notes: call.notes
      };
    } catch (error) {
      logger.structuredLog('error', 'audio-calls', 'Failed to end audio call', null, {
        callId,
        duration,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Получить звонок по ID
   */
  async getAudioCallById(callId) {
    const call = await audioCallsRepo.selectById(callId);

    if (!call) {
      return null;
    }

    return {
      id: call.id,
      userId: call.userId,
      startedAt: new Date(call.startedAt),
      endedAt: call.endedAt ? new Date(call.endedAt) : null,
      duration: call.duration,
      status: call.status,
      notes: call.notes,
      createdAt: new Date(call.createdAt)
    };
  }

  /**
   * Получить звонки пользователя
   */
  async getUserAudioCalls(userId, limit = 20, offset = 0) {
    const calls = await audioCallsRepo.selectByUserId(userId, limit, offset);

    return calls.map(call => ({
      id: call.id,
      userId: call.userId,
      startedAt: new Date(call.startedAt),
      endedAt: call.endedAt ? new Date(call.endedAt) : null,
      duration: call.duration,
      status: call.status,
      notes: call.notes,
      createdAt: new Date(call.createdAt)
    }));
  }

  /**
   * Обновить статус звонка
   */
  async updateAudioCallStatus(callId, status, notes = null) {
    const validStatuses = ['active', 'completed', 'failed'];
    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid status: ${status}`);
    }

    const call = await audioCallsRepo.updateStatus(callId, status, notes);

    if (!call) {
      throw new Error('Audio call not found');
    }

    logger.structuredLog('info', 'audio-calls', 'Audio call status updated', null, {
      callId,
      status,
      userId: call.userId,
      action: 'status_updated'
    });

    return {
      id: call.id,
      userId: call.userId,
      startedAt: new Date(call.startedAt),
      endedAt: call.endedAt ? new Date(call.endedAt) : null,
      duration: call.duration,
      status: call.status,
      notes: call.notes,
      createdAt: new Date(call.createdAt)
    };
  }
}

module.exports = new AudioCallsService();
