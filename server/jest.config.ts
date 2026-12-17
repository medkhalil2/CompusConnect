import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  moduleNameMapper: { '^@contract$': '<rootDir>/../shared/api-contract.ts' },
  transform: { '^.+\\.ts$': ['ts-jest', { diagnostics: true }] },
  collectCoverageFrom: ['src/**/*.ts', '!src/index.ts', '!src/seed/**'],
  // Enforced under test:ci (--coverage).
  // Branches 70 (measured 75): matches the client's core gate. Statements/lines/functions are 94-96.
  coverageThreshold: { global: { statements: 80, lines: 80, branches: 70, functions: 80 } },
  // Coverage instrumentation + parallel workers building indexes exceeds the 5 s default hook timeout.
  testTimeout: 30000,
  maxWorkers: 4,
};

export default config;
