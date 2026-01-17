const express = require('express');
const { validateBody, validateQuery } = require('../../middlewares/validate');
const { sendSuccess } = require('../../middlewares/response-helper');
const logger = require('../../logger');
const walletService = require('./wallet.service');
const { getWalletSchema, topupWalletSchema, debitWalletSchema } = require('./wallet.validators');

const router = express.Router();

/**
 * GET /api/wallet - Получить кошелек пользователя
 */
router.get('/', validateQuery(getWalletSchema), async (req, res) => {
  const { userId } = req.query;
  const wallet = await walletService.getWallet(userId);

  // Конвертируем баланс из копеек в рубли для совместимости с фронтендом
  const responseData = {
    ...wallet,
    balance: Number((wallet.balance / 100).toFixed(2)), // рубли
    balanceKopecks: wallet.balance, // копейки
    balanceRubles: Number((wallet.balance / 100).toFixed(2)), // рубли (для ясности)
  };

  sendSuccess(res, responseData);
});

/**
 * POST /api/wallet/topup - Пополнить кошелек
 */
router.post('/topup', validateBody(topupWalletSchema), async (req, res) => {
  const { userId, amount, meta } = req.body;

  // Преобразуем amount в копейки
  const amountKopecks = Math.round(amount * 100);

  const result = await walletService.credit({
    userId,
    amount: amountKopecks,
    reason: 'topup',
    description: meta ? JSON.stringify(meta) : '',
    idempotencyKey: meta?.idempotencyKey
  });

  const responseData = {
    balance: Number((result.wallet.balance / 100).toFixed(2)),
    balanceKopecks: result.wallet.balance,
    transaction: {
      ...result.transaction,
      amountRub: Number((result.transaction.amount / 100).toFixed(2)),
    },
    idempotent: result.idempotent
  };

  sendSuccess(res, responseData);
});

/**
 * POST /api/wallet/debit - Списать с кошелька
 */
router.post('/debit', async (req, res) => {
  try {
    const { userId, amount, reason, idempotencyKey } = req.body;

    console.log('Wallet debit request:', { userId, amount, reason, idempotencyKey });

    // Конвертируем рубли в копейки
    const amountKopecks = Math.round(amount * 100);

    // Используем реальный walletService.debit
    const result = await walletService.debit({
      userId,
      amount: amountKopecks,
      reason: reason || 'debit',
      description: '',
      idempotencyKey
    });

    // Возвращаем результат в том же формате, что и имитация
    const responseData = {
      ok: true,
      balance: Number((result.wallet.balance / 100).toFixed(2)),
      balanceKopecks: result.wallet.balance,
      transaction: {
        id: result.transaction.id,
        userId,
        amount: result.transaction.amount,
        amountRub: Number((result.transaction.amount / 100).toFixed(2)),
        type: 'debit',
        reason: reason || 'debit',
        description: result.transaction.description || '',
        idempotencyKey: result.transaction.idempotencyKey,
        createdAt: result.transaction.createdAt?.toISOString() || new Date().toISOString()
      },
      idempotent: result.idempotent
    };

    console.log('Wallet debit successful:', responseData);

    sendSuccess(res, responseData);

  } catch (error) {
    console.error('Wallet debit error:', error);

    if (error.code === 'INSUFFICIENT_FUNDS') {
      return res.status(402).json({
        ok: false,
        error: { code: 'INSUFFICIENT_FUNDS', message: 'Недостаточно средств на кошельке' }
      });
    }

    res.status(500).json({
      ok: false,
      error: { code: 'INTERNAL_ERROR', message: 'Ошибка при списании средств' }
    });
  }
});

module.exports = router;
