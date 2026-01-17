const { db, createId, sqlite } = require('../../db');

class UsersRepository {
  async createUser(userData) {
    const now = Date.now();
    const stmt = sqlite.prepare(`
      INSERT INTO users (id, email, name, password_hash, avatar, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const id = userData.id || `user_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;

    stmt.run(
      id,
      userData.email,
      userData.name,
      userData.passwordHash,
      userData.avatar || null,
      now,
      now
    );

    return this.getUserById(id);
  }

  async getUserById(id) {
    const stmt = sqlite.prepare('SELECT * FROM users WHERE id = ?');
    return stmt.get(id) || null;
  }

  async getUserByEmail(email) {
    const stmt = sqlite.prepare('SELECT * FROM users WHERE email = ?');
    return stmt.get(email) || null;
  }

  async updateUser(id, updates) {
    const now = Date.now();
    const fields = [];
    const values = [];

    if (updates.email !== undefined) {
      fields.push('email = ?');
      values.push(updates.email);
    }
    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.passwordHash !== undefined) {
      fields.push('password_hash = ?');
      values.push(updates.passwordHash);
    }
    if (updates.avatar !== undefined) {
      fields.push('avatar = ?');
      values.push(updates.avatar);
    }

    if (fields.length === 0) return this.getUserById(id);

    fields.push('updated_at = ?');
    values.push(now);
    values.push(id);

    const stmt = sqlite.prepare(`
      UPDATE users SET ${fields.join(', ')} WHERE id = ?
    `);

    stmt.run(...values);
    return this.getUserById(id);
  }

  async deleteUser(id) {
    const user = this.getUserById(id);
    if (!user) return null;

    const stmt = sqlite.prepare('DELETE FROM users WHERE id = ?');
    stmt.run(id);
    return user;
  }
}

module.exports = new UsersRepository();
