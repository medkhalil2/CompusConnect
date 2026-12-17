import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  moduleNameMapper: { '^@contract$': '<rootDir>/../shared/api-contract.ts' },
  transform: { '^.+\\.ts$': ['ts-jest', { diagnostics: true }] },
  collectCoverageFrom: ['src/**/*.ts', '!src/index.ts', '!src/seed/**'],
};

export default config;
