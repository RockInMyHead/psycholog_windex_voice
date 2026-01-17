const { sqlite, createId } = require('../../db');

/**
 * Wallet Repository - чистый доступ к данным кошелька
 * Использует прямые SQL запросы вместо drizzle schema
 */
class WalletRepository {
  /**
   * Получить кошелек по userId
   */
  async getWalletByUserId(dbOrTx, userId) {
    const stmt = dbOrTx.prepare('SELECT * FROM wallets WHERE user_id = ?');
    const result = stmt.get(userId);
    return result || null;
  }

  /**
   * Создать новый кошелек
   */
  async createWallet(dbOrTx, userId) {
    const now = Date.now();
    const stmt = dbOrTx.prepare(`
      INSERT INTO wallets (user_id, balance, created_at, updated_at)
      VALUES (?, 0, ?, ?)
    `);
    stmt.run(userId, now, now);
    return this.getWalletByUserId(dbOrTx, userId);
  }

  /**
   * Обновить баланс кошелька
   */
  async updateBalance(dbOrTx = db, userId, newBalance) {
    const now = Date.now();
    const stmt = dbOrTx.prepare(`
      UPDATE wallets SET balance = ?, updated_at = ? WHERE user_id = ?
    `);
    stmt.run(newBalance, now, userId);
  }

  /**
   * Вставить транзакцию
   */
  async insertTransaction(dbOrTx = db, userId, type, amount, reason, description, idempotencyKey) {
    const transactionId = createId();
    const now = Date.now();
    const meta = description ? JSON.stringify({ reason, description }) : (reason ? JSON.stringify({ reason }) : null);

    const stmt = dbOrTx.prepare(`
      INSERT INTO wallet_transactions (id, user_id, type, amount, meta, idempotency_key, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(transactionId, userId, type, amount, meta, idempotencyKey, now);

    return transactionId;
  }

  /**
   * Получить транзакцию по idempotencyKey
   */
  async getTransactionByIdempotencyKey(dbOrTx = db, idempotencyKey) {
    if (!idempotencyKey) return null;
    const stmt = dbOrTx.prepare('SELECT * FROM wallet_transactions WHERE idempotency_key = ?');
    return stmt.get(idempotencyKey) || null;
  }

  /**
   * Получить транзакции пользователя
   */
  async getUserTransactions(dbOrTx = db, userId, limit = 20) {
    const stmt = dbOrTx.prepare(`
      SELECT * FROM wallet_transactions
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `);
    return stmt.all(userId, limit);
  }

  /**
   * Проверить существование платежной транзакции
   */
  async hasPaymentTransaction(dbOrTx = db, paymentId) {
    if (!paymentId) return false;
    const stmt = dbOrTx.prepare(`
      SELECT COUNT(*) as count FROM wallet_transactions
      WHERE type = 'credit' AND meta LIKE ?
    `);
    const result = stmt.get(`%${paymentId}%`);
    return result.count > 0;
  }
}

module.exports = new WalletRepository();
