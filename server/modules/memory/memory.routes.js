const express = require('express');
const { validateBody, validateParams } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const memoryService = require('./memory.service');
const { appendMemorySchema, memoryParamsSchema } = require('./memory.validators');

const router = express.Router();

/**
 * GET /api/memory/:userId/:type - Получить память пользователя
 */
router.get('/:userId/:type', validateParams(memoryParamsSchema), async (req, res) => {
  const { userId, type } = req.params;

  const memory = await memoryService.getMemory(userId, type);

  sendSuccess(res, {
    userId: memory.userId,
    type: memory.type,
    content: memory.content,
    updatedAt: memory.updatedAt
  });
});

/**
 * POST /api/memory/:userId/:type/append - Дописать к памяти
 */
router.post('/:userId/:type/append', [
  validateParams(memoryParamsSchema),
  validateBody(appendMemorySchema)
], async (req, res) => {
  const { userId, type } = req.params;
  const { content } = req.body;

  const memory = await memoryService.appendToMemory(userId, type, content);

  sendSuccess(res, {
    userId: memory.userId,
    type: memory.type,
    content: memory.content,
    updatedAt: memory.updatedAt,
    appended: true
  });
});

/**
 * DELETE /api/memory/:userId/:type - Очистить память
 */
router.delete('/:userId/:type', validateParams(memoryParamsSchema), async (req, res) => {
  const { userId, type } = req.params;

  const memory = await memoryService.clearMemory(userId, type);

  sendSuccess(res, {
    userId: memory.userId,
    type: memory.type,
    content: memory.content,
    updatedAt: memory.updatedAt,
    cleared: true
  });
});

module.exports = router;
