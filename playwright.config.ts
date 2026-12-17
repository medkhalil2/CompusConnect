import { defineConfig, devices } from '@playwright/test';

const API_PORT = 3000;
const E2E_DB = 'campusconnect_e2e';
export const E2E_PASSWORD = 'e2e-demo-password';
export const MONGODB_URI = process.env['MONGODB_URI'] ?? 'mongodb://127.0.0.1:27017';

const serverEnv = {
  PORT: String(API_PORT),
  MONGODB_URI,
  MONGODB_DB: E2E_DB,
  JWT_ACCESS_SECRET: 'e2e-access-secret-not-for-production',
  JWT_REFRESH_SECRET: 'e2e-refresh-secret-not-for-production',
  CLIENT_ORIGIN: 'http://localhost:4200',
  NODE_ENV: 'development',
  SEED_DEMO_PASSWORD: E2E_PASSWORD,
};

/**
 * Reusing a server that is already listening is opt-in (PW_REUSE_SERVERS=1). An API already on :3000 is
 * usually a developer's, connected to the `campusconnect` database, and these specs write to whatever
 * database the API serves while the reseed only touches `campusconnect_e2e`. Without the flag a busy port
 * fails the run instead.
 */
const reuseExistingServer = process.env['PW_REUSE_SERVERS'] === '1';

// The specs share one seeded database and mutate it (registrations, memberships), so they run serially.
// Chromium only: a second browser project would re-run mutations against already-mutated state.
// A retry is safe: every mutating test creates its own users, events and clubs instead of changing seeded ones.
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',

  use: {
    baseURL: 'http://localhost:4200',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  webServer: [
    {
      command: 'npm --prefix server start',
      url: `http://localhost:${API_PORT}/api/health`,
      env: serverEnv,
      reuseExistingServer,
      timeout: 60_000,
    },
    {
      command: 'npm run start',
      url: 'http://localhost:4200',
      reuseExistingServer,
      timeout: 180_000,
    },
  ],
});
