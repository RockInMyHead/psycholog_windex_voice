/**
 * Test data factories for easy test setup
 */

const { createId } = require('../../db');

function createUser(overrides = {}) {
  return {
    id: createId(),
    email: `test-${Date.now()}@example.com`,
    name: 'Test User',
    passwordHash: 'hashed_password',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides
  };
}

function createWallet(userId, balance = 1000, overrides = {}) {
  return {
    id: createId(),
    userId,
    balance,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides
  };
}

function createChatSession(userId, overrides = {}) {
  return {
    id: createId(),
    userId,
    title: 'Test Chat Session',
    messageCount: 0,
    createdAt: Date.now(),
    endedAt: null,
    ...overrides
  };
}

function createPayment(userId, overrides = {}) {
  return {
    id: createId(),
    provider: 'yookassa',
    providerPaymentId: `payment_${Date.now()}`,
    userId,
    amount: 800, // 8 rubles in kopecks
    currency: 'RUB',
    plan: 'test_plan',
    status: 'pending',
    creditedAt: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides
  };
}

function createAudioCall(userId, overrides = {}) {
  return {
    id: createId(),
    userId,
    startedAt: Date.now(),
    endedAt: null,
    duration: 0,
    status: 'active',
    notes: null,
    createdAt: Date.now(),
    ...overrides
  };
}

function createChatMessage(sessionId, userId, content, role = 'user', overrides = {}) {
  return {
    id: createId(),
    sessionId,
    userId,
    content,
    role,
    timestamp: Date.now(),
    ...overrides
  };
}

module.exports = {
  createUser,
  createWallet,
  createChatSession,
  createPayment,
  createAudioCall,
  createChatMessage
};
