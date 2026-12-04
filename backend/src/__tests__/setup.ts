// Global test setup
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/recruitment_test';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key';

// Suppress console output during tests (comment out to debug)
// global.console = {
//   ...console,
//   log: jest.fn(),
//   debug: jest.fn(),
//   info: jest.fn(),
//   warn: jest.fn(),
// };
