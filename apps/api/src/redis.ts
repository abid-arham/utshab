import { Redis } from 'ioredis';

/**
 * Creates a Redis client. Commands fail fast instead of queueing while the
 * connection is down, so a readiness probe reports an outage rather than
 * hanging; connection errors surface on the client's 'error' event.
 */
export function createRedis(url: string): Redis {
  return new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false });
}

/** Resolves when Redis answers PING; rejects when it is unreachable. */
export async function pingRedis(redis: Redis): Promise<void> {
  await redis.ping();
}
