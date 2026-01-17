#!/usr/bin/env node

/**
 * Проверка целостности базы данных
 * Проверяет уникальности, FK и бизнес-правила
 */

const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.SQLITE_PATH || path.join(__dirname, '../data/app.db');

console.log('🔍 Проверка целостности базы данных...');
console.log(`📍 Путь к БД: ${DB_PATH}`);

try {
  const db = new Database(DB_PATH);

  // Включаем FK если еще не включены
  db.pragma('foreign_keys = ON');

  console.log('✅ БД открыта успешно');

  // Проверка 1: Уникальность email в users
  console.log('\n1️⃣ Проверка уникальности email в users...');
  const emailDuplicates = db.prepare(`
    SELECT email, COUNT(*) as count
    FROM users
    GROUP BY email
    HAVING count > 1
  `).all();

  if (emailDuplicates.length > 0) {
    console.error('❌ Найдены дубликаты email:', emailDuplicates);
    process.exit(1);
  } else {
    console.log('✅ Email уникальны');
  }

  // Проверка 2: Уникальность wallet user_id
  console.log('\n2️⃣ Проверка уникальности wallet user_id...');
  const walletDuplicates = db.prepare(`
    SELECT user_id, COUNT(*) as count
    FROM wallets
    GROUP BY user_id
    HAVING count > 1
  `).all();

  if (walletDuplicates.length > 0) {
    console.error('❌ Найдены дубликаты wallet user_id:', walletDuplicates);
    process.exit(1);
  } else {
    console.log('✅ Wallet user_id уникальны');
  }

  // Проверка 3: Уникальность idempotency_key в wallet_transactions
  console.log('\n3️⃣ Проверка уникальности idempotency_key в транзакциях...');
  const idempotencyDuplicates = db.prepare(`
    SELECT idempotency_key, COUNT(*) as count
    FROM wallet_transactions
    WHERE idempotency_key IS NOT NULL
    GROUP BY idempotency_key
    HAVING count > 1
  `).all();

  if (idempotencyDuplicates.length > 0) {
    console.error('❌ Найдены дубликаты idempotency_key:', idempotencyDuplicates);
    process.exit(1);
  } else {
    console.log('✅ Idempotency_key уникальны');
  }

  // Проверка 4: Foreign Keys - wallets -> users
  console.log('\n4️⃣ Проверка FK: wallets -> users...');
  const orphanedWallets = db.prepare(`
    SELECT w.user_id
    FROM wallets w
    LEFT JOIN users u ON w.user_id = u.id
    WHERE u.id IS NULL
  `).all();

  if (orphanedWallets.length > 0) {
    console.error('❌ Найдены wallets без users:', orphanedWallets);
    process.exit(1);
  } else {
    console.log('✅ Все wallets имеют соответствующих users');
  }

  // Проверка 5: Foreign Keys - wallet_transactions -> wallets
  console.log('\n5️⃣ Проверка FK: wallet_transactions -> wallets...');
  const orphanedTransactions = db.prepare(`
    SELECT wt.id, wt.user_id
    FROM wallet_transactions wt
    LEFT JOIN wallets w ON wt.user_id = w.user_id
    WHERE w.user_id IS NULL
  `).all();

  if (orphanedTransactions.length > 0) {
    console.error('❌ Найдены транзакции без wallets:', orphanedTransactions);
    process.exit(1);
  } else {
    console.log('✅ Все транзакции имеют соответствующие wallets');
  }

  // Проверка 6: Балансы корректны
  console.log('\n6️⃣ Проверка корректности балансов...');
  const balanceInconsistencies = db.prepare(`
    SELECT
      w.user_id,
      w.balance as wallet_balance,
      COALESCE(SUM(CASE WHEN wt.type = 'credit' THEN wt.amount ELSE -wt.amount END), 0) as calculated_balance
    FROM wallets w
    LEFT JOIN wallet_transactions wt ON w.user_id = wt.user_id
    GROUP BY w.user_id, w.balance
    HAVING w.balance != COALESCE(SUM(CASE WHEN wt.type = 'credit' THEN wt.amount ELSE -wt.amount END), 0)
  `).all();

  if (balanceInconsistencies.length > 0) {
    console.error('❌ Найдены несоответствия балансов:', balanceInconsistencies);
    process.exit(1);
  } else {
    console.log('✅ Балансы корректны');
  }

  db.close();
  console.log('\n🎉 Все проверки пройдены! База данных целостна.');

} catch (error) {
  console.error('❌ Ошибка при проверке БД:', error);
  process.exit(1);
}












