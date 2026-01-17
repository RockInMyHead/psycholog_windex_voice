const usersRepo = require('./users.repo');
const walletService = require('../wallet/wallet.service');
const { ErrorCodes } = require('../../utils/errors');
const crypto = require('crypto');

class UsersService {
  constructor() {
    this.repo = usersRepo;
  }

  // Password hashing utilities
  hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
  }

  verifyPassword(password, storedHash) {
    if (!storedHash) {
      return false;
    }

    const [salt, key] = storedHash.split(':');
    if (!salt || !key) {
      return false;
    }

    const hashedBuffer = crypto.scryptSync(password, salt, 64);
    const keyBuffer = Buffer.from(key, 'hex');

    // constant-time comparison
    return crypto.timingSafeEqual(hashedBuffer, keyBuffer);
  }

  // User normalization
  normalizeUser(user) {
    if (!user) return undefined;

    return {
      ...user,
      createdAt: new Date(user.createdAt),
      updatedAt: new Date(user.updatedAt),
    };
  }

  // Public user data (without sensitive fields)
  toPublicUser(user) {
    if (!user) return undefined;
    const { passwordHash, ...safeUser } = user;
    return this.normalizeUser(safeUser);
  }

  async createUser(email, name, password) {
    // Check if email already exists
    const existingUser = await this.repo.getUserByEmail(email.toLowerCase());
    if (existingUser) {
      throw ErrorCodes.USER_EMAIL_EXISTS();
    }

    // Hash password
    const passwordHash = this.hashPassword(password);

    // Create user
    const user = await this.repo.createUser({
      id: `user_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`,
      email: email.toLowerCase().trim(),
      name: name.trim(),
      passwordHash
    });

    // Create wallet for new user
    try {
      await walletService.getOrCreateWallet(user.id);
      // Add signup bonus
      await walletService.credit({ userId: user.id, amount: 10000, reason: 'signup_bonus' }); // 100 RUB
    } catch (walletError) {
      console.error('Failed to create wallet for user:', user.id, walletError);
      // Don't fail user creation if wallet creation fails
    }

    return this.toPublicUser(user);
  }

  async getUserById(id) {
    const user = await this.repo.getUserById(id);
    return user ? this.toPublicUser(user) : null;
  }

  async getUserByEmail(email) {
    const user = await this.repo.getUserByEmail(email.toLowerCase());
    return user ? this.toPublicUser(user) : null;
  }

  async setPassword(id, password) {
    // Hash the new password
    const passwordHash = this.hashPassword(password);

    // Update user with new password hash
    return await this.updateUser(id, { passwordHash });
  }

  async updateUser(id, updates) {
    // Validate user exists
    await this.getUserById(id); // Will throw if not found

    // Normalize email if provided
    if (updates.email) {
      updates.email = updates.email.toLowerCase().trim();

      // Check email uniqueness if changing
      const existingUser = await this.repo.getUserByEmail(updates.email);
      if (existingUser && existingUser.id !== id) {
        throw ErrorCodes.USER_EMAIL_EXISTS();
      }
    }

    // Normalize name if provided
    if (updates.name) {
      updates.name = updates.name.trim();
    }

    const updatedUser = await this.repo.updateUser(id, updates);
    if (!updatedUser) {
      throw ErrorCodes.USER_NOT_FOUND();
    }

    return this.toPublicUser(updatedUser);
  }

  async getOrCreateUser(email, name) {
    const existing = await this.getUserByEmail(email);
    if (existing) return existing;

    return this.createUserWithoutPassword(email, name);
  }

  async createUserWithoutPassword(email, name) {
    // Check if email already exists (double check)
    const existingUser = await this.repo.getUserByEmail(email.toLowerCase());
    if (existingUser) {
      return this.toPublicUser(existingUser);
    }

    // Create user without password
    const user = await this.repo.createUser({
      id: `user_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`,
      email: email.toLowerCase().trim(),
      name: name.trim(),
      passwordHash: null // No password initially
    });

    // Create wallet for anonymous user
    try {
      await walletService.getOrCreateWallet(user.id);
      // Add signup bonus for anonymous users
      await walletService.credit({ userId: user.id, amount: 10000, reason: 'signup_bonus' }); // 100 RUB
    } catch (walletError) {
      console.error('Failed to create wallet for anonymous user:', user.id, walletError);
      // Don't fail user creation if wallet creation fails
    }

    return this.toPublicUser(user);
  }

  async authenticateUser(email, password) {
    const user = await this.getUserByEmail(email);
    if (!user) {
      return null;
    }

    // Get full user with password hash for verification
    const fullUser = await this.repo.getUserById(user.id);
    if (!fullUser || !this.verifyPassword(password, fullUser.passwordHash)) {
      return null;
    }

    return this.toPublicUser(fullUser);
  }

  // Alias for backward compatibility
  async verifyCredentials(email, password) {
    return this.authenticateUser(email, password);
  }
}

module.exports = new UsersService();
