/**
 * Test database helper for integration tests
 * Creates isolated SQLite database for each test suite
 */

const Database = require('better-sqlite3');
const { drizzle } = require('drizzle-orm/better-sqlite3');
const path = require('path');
const fs = require('fs');

// Import schema
const schema = require('../../db/schema');

function createTestDb() {
  // Create temp directory if it doesn't exist
  const tempDir = path.join(__dirname, '../../tmp');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  // Create unique database file
  const dbPath = path.join(tempDir, `test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  const sqlite = new Database(dbPath);

  // Configure for testing
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');

  const db = drizzle(sqlite, { schema });

  // Apply migrations (simplified - in real app you'd run actual migrations)
  // For now, we'll assume schema is already set up
  // In production, you'd run: npm run db:migrate

  return {
    db,
    sqlite,
    cleanup: () => {
      try {
        sqlite.close();
        if (fs.existsSync(dbPath)) {
          fs.unlinkSync(dbPath);
        }
        // Also cleanup WAL files
        const walPath = dbPath + '-wal';
        const shmPath = dbPath + '-shm';
        if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
        if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
      } catch (error) {
        console.warn('Failed to cleanup test database:', error.message);
      }
    }
  };
}

function setupTestData(db) {
  // Helper function to populate test data
  // This would be used by individual test files
  return {
    async createUser(userData) {
      // Implementation would use db.insert(schema.users).values(userData)
      return userData;
    },

    async createWallet(walletData) {
      // Implementation would use db.insert(schema.wallets).values(walletData)
      return walletData;
    }
  };
}

module.exports = {
  createTestDb,
  setupTestData
};
