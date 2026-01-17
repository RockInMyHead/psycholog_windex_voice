/**
 * Mock webhook payloads for testing
 */

const paymentSucceededPayload = {
  event: 'payment.succeeded',
  object: {
    id: 'test_payment_123',
    status: 'succeeded',
    amount: {
      value: '8.00',
      currency: 'RUB'
    },
    metadata: {
      userId: 'test_user_123',
      plan: 'test_plan',
      clientIdempotencyKey: 'test_key_123'
    }
  }
};

const paymentCanceledPayload = {
  event: 'payment.canceled',
  object: {
    id: 'test_payment_456',
    status: 'canceled',
    amount: {
      value: '8.00',
      currency: 'RUB'
    },
    metadata: {
      userId: 'test_user_456',
      plan: 'test_plan'
    }
  }
};

const paymentFailedPayload = {
  event: 'payment.failed',
  object: {
    id: 'test_payment_789',
    status: 'failed',
    amount: {
      value: '8.00',
      currency: 'RUB'
    },
    metadata: {
      userId: 'test_user_789',
      plan: 'test_plan'
    }
  }
};

module.exports = {
  paymentSucceededPayload,
  paymentCanceledPayload,
  paymentFailedPayload
};
