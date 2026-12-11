module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    roots: ['<rootDir>/src'],
    globalSetup: '<rootDir>/src/test/globalSetup.ts', // runs once before all tests
  };