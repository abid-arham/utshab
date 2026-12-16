/**
 * Testcontainers helpers for integration tests (`*.int.test.ts`).
 * Each starts a throwaway container; call `stop()` in `afterAll`.
 * Docker must be running.
 */
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer, type StartedRedisContainer } from '@testcontainers/redis';

/** Keep in step with docker-compose.yml (P0.5) and production. */
export const POSTGRES_IMAGE = 'postgres:17-alpine';
export const REDIS_IMAGE = 'redis:8-alpine';

export interface TestPostgres {
  container: StartedPostgreSqlContainer;
  url: string;
  stop: () => Promise<void>;
}

export interface TestRedis {
  container: StartedRedisContainer;
  url: string;
  stop: () => Promise<void>;
}

export async function startPostgres(): Promise<TestPostgres> {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE)
    .withDatabase('utshab_test')
    .withUsername('utshab')
    .withPassword('utshab')
    .start();
  return {
    container,
    url: container.getConnectionUri(),
    stop: async () => {
      await container.stop();
    },
  };
}

export async function startRedis(): Promise<TestRedis> {
  const container = await new RedisContainer(REDIS_IMAGE).start();
  return {
    container,
    url: container.getConnectionUrl(),
    stop: async () => {
      await container.stop();
    },
  };
}
