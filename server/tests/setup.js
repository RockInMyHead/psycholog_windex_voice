/**
 * Jest setup file
 * Global test setup and mocks
 */

// Mock OpenAI client
jest.mock('openai', () => ({
  OpenAI: jest.fn().mockImplementation(() => ({
    audio: {
      transcriptions: {
        create: jest.fn().mockResolvedValue({
          text: 'Mock transcription response'
        })
      },
      speech: {
        create: jest.fn().mockResolvedValue(
          new ArrayBuffer(1024) // Mock audio buffer
        )
      }
    },
    chat: {
      completions: {
        create: jest.fn().mockResolvedValue({
          choices: [{
            message: {
              content: 'Mock AI response'
            }
          }]
        })
      }
    }
  }))
}));

// Mock external services
jest.mock('../clients/yookassaClient', () => ({
  createPayment: jest.fn().mockResolvedValue({
    id: 'mock_payment_id',
    confirmation: {
      confirmation_url: 'https://mock.url'
    }
  })
}));

// Global test utilities
global.testUtils = {
  createMockRepo: () => ({
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn()
  }),

  createMockService: () => ({
    execute: jest.fn(),
    validate: jest.fn()
  })
};

// Cleanup after each test
afterEach(() => {
  jest.clearAllMocks();
});
