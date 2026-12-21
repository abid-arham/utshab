import { createServer } from 'node:http';
import { drizzle } from 'drizzle-orm/node-postgres';
import { ConfigError, loadConfig, type Config } from './config.js';
import { createPool, pingPostgres } from './db.js';
import { createApp } from './http/app.js';
import { finishClosedPlays } from './modules/game/engine.js';
import { createMessengerClient } from './modules/messenger/client.js';
import { respond } from './modules/messenger/conversation.js';
import { createInboundQueue, startInboundWorker } from './modules/messenger/inbound-queue.js';
import { registerMessengerWebhook } from './modules/messenger/webhook.js';
import { createLogger } from './logger.js';
import { createRedis, pingRedis } from './redis.js';
import { readPackageInfo } from './version.js';

const { name, version } = readPackageInfo();

let config: Config;
try {
  config = loadConfig();
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(`utshab ${name} v${version} refused to start.\n${error.message}`);
    console.error('Copy .env.example to .env, or set these variables in the environment.');
    process.exit(1);
  }
  throw error;
}

const logger = createLogger(config);

const pool = createPool(config.databaseUrl);
pool.on('error', (err) => {
  logger.error({ err }, 'postgres pool error');
});

const redis = createRedis(config.redisUrl);
redis.on('error', (err) => {
  logger.warn({ err }, 'redis connection error');
});

const db = drizzle(pool);
const sendMessage = createMessengerClient({ pageToken: config.messengerPageToken });
const inbound = createInboundQueue(config.redisUrl, logger);
const worker = startInboundWorker(config.redisUrl, logger, async (event) => {
  await sendMessage(event.senderId, await respond(db, event));
});

// Pay players who left a game unfinished, soon after it closes, and delete old messages.
const sweep = setInterval(() => {
  finishClosedPlays(db).catch((err: unknown) => {
    logger.error({ err }, 'could not finish closed plays');
  });
  inbound.clean().catch((err: unknown) => {
    logger.warn({ err }, 'could not clean the inbound queue');
  });
}, 60_000);

const app = createApp({
  logger,
  version,
  readinessChecks: {
    postgres: () => pingPostgres(pool),
    redis: () => pingRedis(redis),
  },
  registerRoutes: (a) => {
    registerMessengerWebhook(a, {
      verifyToken: config.messengerVerifyToken,
      appSecret: config.metaAppSecret,
      onEvents: inbound.add,
    });
  },
});

const server = createServer(app);
server.on('error', (err) => {
  logger.fatal({ err }, 'server failed to start');
  process.exit(1);
});
server.listen(config.port, () => {
  logger.info({ port: config.port, env: config.nodeEnv, version }, 'utshab api listening');
});

// Open the first connections now, so the first readiness probe doesn't pay for them.
void Promise.allSettled([pingPostgres(pool), pingRedis(redis)]).then(([postgres, redisPing]) => {
  const state = (r: PromiseSettledResult<void>) => (r.status === 'fulfilled' ? 'ok' : 'down');
  const checks = { postgres: state(postgres), redis: state(redisPing) };
  if (checks.postgres === 'ok' && checks.redis === 'ok')
    logger.info({ checks }, 'dependencies ready');
  else logger.warn({ checks }, 'dependencies not ready yet');
});

let shuttingDown = false;
async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');
  setTimeout(() => {
    logger.error('shutdown timed out; forcing exit');
    process.exit(1);
  }, 10_000).unref();
  await new Promise<void>((resolve) =>
    server.close(() => {
      resolve();
    }),
  );
  clearInterval(sweep);
  // Let the events in progress finish before closing what they use.
  await Promise.allSettled([worker.close(), inbound.close()]);
  await Promise.allSettled([pool.end(), redis.quit()]);
  process.exit(0);
}
process.on('SIGTERM', (signal) => void shutdown(signal));
process.on('SIGINT', (signal) => void shutdown(signal));
