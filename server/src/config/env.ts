import { existsSync } from 'node:fs';
import path from 'node:path';

// Load server/.env when present; real environment variables win over file values.
const envFile = path.resolve(__dirname, '../../.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export const PLACEHOLDER_ACCESS_SECRET = 'change-me-access-secret';
export const PLACEHOLDER_REFRESH_SECRET = 'change-me-refresh-secret';

export interface Env {
  PORT: number;
  MONGODB_URI: string;
  MONGODB_DB: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  CLIENT_ORIGIN: string;
  NODE_ENV: string;
  SEED_DEMO_PASSWORD: string;
  ENABLE_DEMO_LOGIN: boolean;
  /** Number of reverse proxies in front of the API (nginx = 1). 0 trusts none, so `req.ip` is the socket peer. */
  TRUST_PROXY: number;
  /**
   * Marks the refresh cookie `Secure`. Defaults to on in production; set `false` only where the site is served
   * over plain HTTP (browsers drop a Secure cookie there, so every reload would sign the user out).
   */
  COOKIE_SECURE: boolean;
}

/** `true`/`false` when set, the fallback when unset or empty; any other value refuses to start. */
function parseFlag(name: string, raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === '') return fallback;
  if (raw === 'true' || raw === 'false') return raw === 'true';
  throw new Error(`Invalid ${name}: ${raw} (expected true or false)`);
}

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const nodeEnv = source['NODE_ENV'] ?? 'development';
  const env: Env = {
    PORT: Number(source['PORT'] ?? 3000),
    MONGODB_URI: source['MONGODB_URI'] ?? 'mongodb://127.0.0.1:27017',
    MONGODB_DB: source['MONGODB_DB'] ?? 'campusconnect',
    JWT_ACCESS_SECRET: source['JWT_ACCESS_SECRET'] ?? PLACEHOLDER_ACCESS_SECRET,
    JWT_REFRESH_SECRET: source['JWT_REFRESH_SECRET'] ?? PLACEHOLDER_REFRESH_SECRET,
    CLIENT_ORIGIN: source['CLIENT_ORIGIN'] ?? 'http://localhost:4200',
    NODE_ENV: nodeEnv,
    SEED_DEMO_PASSWORD: source['SEED_DEMO_PASSWORD'] ?? 'change-me-demo-password',
    ENABLE_DEMO_LOGIN: source['ENABLE_DEMO_LOGIN'] === 'true',
    TRUST_PROXY: Number(source['TRUST_PROXY'] ?? 0),
    COOKIE_SECURE: parseFlag('COOKIE_SECURE', source['COOKIE_SECURE'], nodeEnv === 'production'),
  };
  if (!Number.isInteger(env.TRUST_PROXY) || env.TRUST_PROXY < 0) {
    throw new Error(`Invalid TRUST_PROXY: ${source['TRUST_PROXY']}`);
  }
  if (!Number.isInteger(env.PORT) || env.PORT <= 0) {
    throw new Error(`Invalid PORT: ${source['PORT']}`);
  }
  if (
    env.NODE_ENV === 'production' &&
    (env.JWT_ACCESS_SECRET === PLACEHOLDER_ACCESS_SECRET || env.JWT_REFRESH_SECRET === PLACEHOLDER_REFRESH_SECRET)
  ) {
    throw new Error('JWT secrets must be set to non-placeholder values in production');
  }
  return env;
}

export const env: Env = parseEnv(process.env);
