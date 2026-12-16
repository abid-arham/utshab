import { once } from 'node:events';
import type pg from 'pg';
import type { Redis } from 'ioredis';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, pingPostgres } from '../db.js';
import { createLogger } from '../logger.js';
import { createRedis, pingRedis } from '../redis.js';
import {
  startPostgres,
  startRedis,
  type TestPostgres,
  type TestRedis,
} from '../test/containers.js';
import { createApp } from './app.js';

describe('readiness against real services', () => {
  let pgContainer: TestPostgres;
  let redisContainer: TestRedis;
  let pool: pg.Pool;
  let redis: Redis;
  let redisStopped = false;

  beforeAll(async () => {
    [pgContainer, redisContainer] = await Promise.all([startPostgres(), startRedis()]);
    pool = createPool(pgContainer.url);
    redis = createRedis(redisContainer.url);
    redis.on('error', () => undefined); // expected once Redis is stopped
    // Commands fail fast while connecting, so wait for the first connection.
    if (redis.status !== 'ready') await once(redis, 'ready');
  });

  afterAll(async () => {
    redis.disconnect();
    await pool.end();
    await Promise.all([pgContainer.stop(), redisStopped ? undefined : redisContainer.stop()]);
  });

  function app() {
    return createApp({
      logger: createLogger({ logLevel: 'fatal', nodeEnv: 'test' }),
      version: 'test',
      readinessChecks: {
        postgres: () => pingPostgres(pool),
        redis: () => pingRedis(redis),
      },
    });
  }

  it('is ready when Postgres and Redis are up', async () => {
    const res = await request(app()).get('/ready').expect(200);
    expect(res.body).toEqual({ status: 'ready', checks: { postgres: 'ok', redis: 'ok' } });
  });

  it('serves /health', async () => {
    await request(app()).get('/health').expect(200);
  });

  it('reports Redis down once it stops', async () => {
    await redisContainer.stop();
    redisStopped = true;
    const res = await request(app()).get('/ready').expect(503);
    expect(res.body).toEqual({ status: 'not_ready', checks: { postgres: 'ok', redis: 'down' } });
  });
});
