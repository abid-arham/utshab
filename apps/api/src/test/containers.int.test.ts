import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startPostgres, startRedis, type TestPostgres, type TestRedis } from './containers.js';

describe('test containers', () => {
  let pg: TestPostgres;
  let redis: TestRedis;

  beforeAll(async () => {
    [pg, redis] = await Promise.all([startPostgres(), startRedis()]);
  });

  afterAll(async () => {
    await Promise.all([pg.stop(), redis.stop()]);
  });

  it('starts Postgres and accepts queries', async () => {
    expect(pg.url).toMatch(/^postgres(ql)?:\/\/utshab:utshab@.+\/utshab_test$/);
    const result = await pg.container.exec([
      'psql',
      '-U',
      'utshab',
      '-d',
      'utshab_test',
      '-tAc',
      'select 1',
    ]);
    expect(result.exitCode).toBe(0);
    expect(result.output.trim()).toBe('1');
  });

  it('starts Redis and answers PING', async () => {
    expect(redis.url).toMatch(/^redis:\/\//);
    const result = await redis.container.exec(['redis-cli', 'ping']);
    expect(result.output.trim()).toBe('PONG');
  });
});
