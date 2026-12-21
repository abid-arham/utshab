import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './config.js';

const valid = {
  DATABASE_URL: 'postgres://u:secret-db-pass@127.0.0.1:5433/utshab',
  REDIS_URL: 'redis://127.0.0.1:6380',
  MESSENGER_VERIFY_TOKEN: 'test-verify-token',
  META_APP_SECRET: 'test-app-secret',
  MESSENGER_PAGE_TOKEN: 'test-page-token',
};

function problemsFor(env: NodeJS.ProcessEnv): readonly string[] {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigError) return error.problems;
    throw error;
  }
  throw new Error('expected loadConfig to throw');
}

describe('loadConfig', () => {
  it('applies defaults when only the required values are set', () => {
    expect(loadConfig(valid)).toEqual({
      nodeEnv: 'development',
      port: 3000,
      logLevel: 'info',
      databaseUrl: valid.DATABASE_URL,
      redisUrl: valid.REDIS_URL,
      messengerVerifyToken: valid.MESSENGER_VERIFY_TOKEN,
      metaAppSecret: valid.META_APP_SECRET,
      messengerPageToken: valid.MESSENGER_PAGE_TOKEN,
    });
  });

  it('reads every setting', () => {
    const config = loadConfig({
      ...valid,
      NODE_ENV: 'production',
      PORT: '8080',
      LOG_LEVEL: 'warn',
      REDIS_URL: 'rediss://cache.example:6379',
    });
    expect(config).toMatchObject({
      nodeEnv: 'production',
      port: 8080,
      logLevel: 'warn',
      redisUrl: 'rediss://cache.example:6379',
    });
  });

  it('accepts the postgresql:// scheme', () => {
    expect(loadConfig({ ...valid, DATABASE_URL: 'postgresql://u@h/db' }).databaseUrl).toBe(
      'postgresql://u@h/db',
    );
  });

  it('returns a frozen object', () => {
    expect(Object.isFrozen(loadConfig(valid))).toBe(true);
  });

  it('reports every missing required variable at once', () => {
    expect(problemsFor({})).toEqual([
      'DATABASE_URL is required',
      'REDIS_URL is required',
      'MESSENGER_VERIFY_TOKEN is required',
      'META_APP_SECRET is required',
      'MESSENGER_PAGE_TOKEN is required',
    ]);
  });

  it('treats empty strings as missing, and as defaults for optional values', () => {
    expect(problemsFor({ ...valid, DATABASE_URL: '' })).toEqual(['DATABASE_URL is required']);
    expect(loadConfig({ ...valid, PORT: '' }).port).toBe(3000);
  });

  it.each([
    ['PORT', 'abc'],
    ['PORT', '0'],
    ['PORT', '70000'],
    ['PORT', '30.5'],
    ['NODE_ENV', 'staging'],
    ['LOG_LEVEL', 'verbose'],
    ['DATABASE_URL', 'mysql://u@h/db'],
    ['DATABASE_URL', 'not a url'],
    ['REDIS_URL', 'http://127.0.0.1:6380'],
  ])('rejects %s=%s', (name, value) => {
    const problems = problemsFor({ ...valid, [name]: value });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(new RegExp(`^${name}: `));
  });

  it('never includes values in the error message', () => {
    try {
      loadConfig({ DATABASE_URL: 'mysql://u:secret-db-pass@h/db', REDIS_URL: 'nope-secret' });
      expect.unreachable();
    } catch (error) {
      expect(String(error)).not.toMatch(/secret/);
    }
  });
});
