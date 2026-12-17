import { parseEnv } from '../src/config/env';

const secrets = { JWT_ACCESS_SECRET: 'a-real-access-secret', JWT_REFRESH_SECRET: 'a-real-refresh-secret' };

describe('parseEnv COOKIE_SECURE', () => {
  it('defaults to Secure in production and lets an explicit value override NODE_ENV either way', () => {
    expect(parseEnv({ NODE_ENV: 'production', ...secrets }).COOKIE_SECURE).toBe(true);
    expect(parseEnv({ NODE_ENV: 'production', COOKIE_SECURE: 'false', ...secrets }).COOKIE_SECURE).toBe(false);
    expect(parseEnv({ NODE_ENV: 'development' }).COOKIE_SECURE).toBe(false);
    expect(parseEnv({ NODE_ENV: 'development', COOKIE_SECURE: 'true' }).COOKIE_SECURE).toBe(true);
  });

  it('refuses to start on a value that is neither true nor false', () => {
    expect(() => parseEnv({ NODE_ENV: 'production', COOKIE_SECURE: 'no', ...secrets })).toThrow(/COOKIE_SECURE/);
  });
});
