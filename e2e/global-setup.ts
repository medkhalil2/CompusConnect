import { execFileSync } from 'node:child_process';
import * as path from 'node:path';

/** Drops and reseeds the dedicated e2e database before the API starts serving it. */
export default function globalSetup(): void {
  const serverDir = path.resolve(__dirname, '..', 'server');
  execFileSync(process.execPath, ['--import', 'tsx', 'src/seed/seed.ts', '--reset'], {
    cwd: serverDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      MONGODB_URI: process.env['MONGODB_URI'] ?? 'mongodb://127.0.0.1:27017',
      MONGODB_DB: 'campusconnect_e2e',
      JWT_ACCESS_SECRET: 'e2e-access-secret-not-for-production',
      JWT_REFRESH_SECRET: 'e2e-refresh-secret-not-for-production',
      SEED_DEMO_PASSWORD: 'e2e-demo-password',
      NODE_ENV: 'development',
    },
  });
}
