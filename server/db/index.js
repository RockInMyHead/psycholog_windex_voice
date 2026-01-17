const Database = require('better-sqlite3');
const { drizzle } = require('drizzle-orm/better-sqlite3');
const path = require('path');
const fs = require('fs');

// Initialize SQLite database with production-ready path
const DB_PATH = process.env.SQLITE_PATH || path.join(__dirname, '../data/app.db');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  console.log(`[DB] Created data directory: ${dataDir}`);
}

console.log(`[DB] Using database path: ${DB_PATH}`);
const sqlite = new Database(DB_PATH);

// PRODUCTION SETTINGS FOR SQLITE
// ================================

// 1) WAL mode - критично для конкурентности чтения/записи
sqlite.pragma('journal_mode = WAL');

// 2) Foreign keys - реально работают (по умолчанию выключены!)
sqlite.pragma('foreign_keys = ON');

// 3) Busy timeout - ждём 5 секунд, если база занята
sqlite.pragma('busy_timeout = 5000');

// 4) Synchronous mode - баланс между скоростью и надёжностью
// NORMAL достаточен под WAL для большинства случаев
sqlite.pragma('synchronous = NORMAL');

// 5) Cache size - 1GB для лучшей производительности
sqlite.pragma('cache_size = 1000000');

// 6) Temp store - в памяти для скорости
sqlite.pragma('temp_store = MEMORY');

// Create drizzle instance without schema (will add tables dynamically)
const db = drizzle(sqlite);

// Utility for generating IDs (consistent with existing code)
const createId = () => {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
};

// Standardized transaction wrapper using drizzle
async function withTransaction(fn) {
  // For now, just call the function with db (no real transactions yet)
  // TODO: Implement proper drizzle transactions when available
  return fn(db);
}

// Graceful shutdown - закрываем соединение
process.on('SIGINT', () => {
  try {
    console.log('[DB] Closing SQLite connection...');
    sqlite.close();
    console.log('[DB] SQLite connection closed');
  } catch (error) {
    console.error('[DB] Error closing SQLite:', error);
  } finally {
    process.exit(0);
  }
});

process.on('SIGTERM', () => {
  try {
    console.log('[DB] Closing SQLite connection...');
    sqlite.close();
    console.log('[DB] SQLite connection closed');
  } catch (error) {
    console.error('[DB] Error closing SQLite:', error);
  } finally {
    process.exit(0);
  }
});

// Import schema
const schema = require('./schema');

// Export database instance and utilities
module.exports = {
  db,
  sqlite,
  schema,
  createId,
  withTransaction
};
