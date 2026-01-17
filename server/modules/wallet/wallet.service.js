const { db, sqlite, withTransaction } = require('../../db');
const { retryOnBusy } = require('../../db/retry');
const walletRepo = require('./wallet.repo');
const { ErrorCodes } = require('../../utils/errors');

/**
 * Wallet Service - бизнес-логика кошелька
 * Правила, проверки, сценарии использования
 */
class WalletService {
  constructor() {
    // Simple in-memory storage for testing
    this.wallets = new Map();
  }
  /**
   * Получить или создать кошелек пользователя
   */
  async getOrCreateWallet(userId) {
    let wallet = await walletRepo.getWalletByUserId(sqlite, userId);
    if (!wallet) {
      // Create wallet with 0 balance, signup bonus will be added via credit
      await walletRepo.createWallet(sqlite, userId, 0);
      wallet = await walletRepo.getWalletByUserId(sqlite, userId);
    }
    return wallet;
  }

  /**
   * Получить полный кошелек с транзакциями
   */
  async getWallet(userId, limit = 20) {
    const wallet = await this.getOrCreateWallet(userId);
    const transactions = await walletRepo.getUserTransactions(sqlite, userId, limit);

    return {
      userId,
      balance: wallet.balance,
      transactions: transactions.map(tx => ({
        id: tx.id,
        type: tx.type,
        amount: tx.amount,
        amountRub: Number((tx.amount / 100).toFixed(2)),
        createdAt: tx.createdAt,
        idempotencyKey: tx.idempotencyKey,
        reason: tx.reason,
        description: tx.description
      }))
    };
  }

  /**
   * Зачислить средства на кошелек (credit)
   */
  async credit({ userId, amount, reason = 'topup', description = '', idempotencyKey = null }) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw ErrorCodes.VALIDATION_ERROR([{ path: 'amount', message: 'Сумма должна быть положительным числом' }]);
    }

    // Idempotency check
    if (idempotencyKey) {
      const existingTx = await walletRepo.getTransactionByIdempotencyKey(sqlite, idempotencyKey);
      if (existingTx) {
        const wallet = await walletRepo.getWalletByUserId(sqlite, userId);
        return {
          wallet,
          transaction: existingTx,
          idempotent: true
        };
      }
    }

    // Get or create wallet
    const wallet = await this.getOrCreateWallet(userId);

    // Insert transaction and update balance
    const transactionId = await walletRepo.insertTransaction(sqlite, userId, 'credit', amount, reason, description, idempotencyKey);
    await walletRepo.updateBalance(sqlite, userId, wallet.balance + amount);

    // Return updated wallet
    const updatedWallet = await walletRepo.getWalletByUserId(sqlite, userId);
    const newTransaction = await walletRepo.getUserTransactions(sqlite, userId, 1);

    return {
      wallet: updatedWallet,
      transaction: newTransaction[0],
      idempotent: false
    };
  }

  /**
   * Списать средства с кошелька (debit)
   */
  async debit({ userId, amount, reason = 'debit', description = '', idempotencyKey = null }) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw ErrorCodes.VALIDATION_ERROR([{ path: 'amount', message: 'Сумма должна быть положительным числом' }]);
    }

    // Idempotency check
    if (idempotencyKey) {
      const existingTx = await walletRepo.getTransactionByIdempotencyKey(sqlite, idempotencyKey);
      if (existingTx) {
        const wallet = await walletRepo.getWalletByUserId(sqlite, userId);
        return {
          wallet,
          transaction: existingTx,
          idempotent: true
        };
      }
    }

    // Ensure wallet exists and check balance
    const wallet = await this.getOrCreateWallet(userId);
    if (!wallet) {
      throw ErrorCodes.INTERNAL_ERROR();
    }

    if (wallet.balance < amount) {
      throw ErrorCodes.INSUFFICIENT_FUNDS();
    }

    // Insert transaction and update balance
    const transactionId = await walletRepo.insertTransaction(sqlite, userId, 'debit', amount, reason, description, idempotencyKey);
    await walletRepo.updateBalance(sqlite, userId, wallet.balance - amount);

    // Return updated wallet
    const updatedWallet = await walletRepo.getWalletByUserId(sqlite, userId);
    const newTransaction = await walletRepo.getUserTransactions(sqlite, userId, 1);

    return {
      wallet: updatedWallet,
      transaction: newTransaction[0],
      idempotent: false
    };
  }

  /**
   * Проверить существование платежной транзакции (для обратной совместимости)
   */
  async hasPaymentTransaction(paymentId) {
    return walletRepo.hasPaymentTransaction(db, paymentId);
  }
}

module.exports = new WalletService();
