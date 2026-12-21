import { Queue, Worker } from 'bullmq';
import type { Logger } from 'pino';
import { withTimeout } from '../../http/app.js';
import type { InboundEvent } from './events.js';

const QUEUE = 'messenger-inbound';
/** How long a finished event is remembered, so that Meta sending it again does nothing. */
const REMEMBER_SECONDS = 24 * 60 * 60;
/** Failed events are kept longer, to find out why. The privacy notice promises at most 7 days. */
const KEEP_FAILED_SECONDS = 6 * REMEMBER_SECONDS;

/** BullMQ waits for a first connection for as long as it takes, which would leave Meta hanging. */
const ADD_TIMEOUT_MS = 3_000;

export interface InboundQueue {
  add: (events: InboundEvent[]) => Promise<void>;
  /** Deletes old events, which hold what players wrote. Call it regularly. */
  clean: () => Promise<void>;
  close: () => Promise<void>;
}

/** Holds events in Redis, so that Meta gets its answer before we do the work. */
export function createInboundQueue(redisUrl: string, logger: Logger): InboundQueue {
  const queue = new Queue<InboundEvent>(QUEUE, {
    // Fail fast when Redis is down: the webhook then answers 500 and Meta tries again later.
    connection: { url: redisUrl, enableOfflineQueue: false, maxRetriesPerRequest: 1 },
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1_000 },
      removeOnComplete: { age: REMEMBER_SECONDS },
      removeOnFail: { age: KEEP_FAILED_SECONDS },
    },
  });
  queue.on('error', (err) => {
    logger.warn({ err }, 'inbound queue error');
  });
  return {
    add: async (events) => {
      const added = queue.addBulk(
        // BullMQ ignores a job whose ID it already has. IDs can't contain a colon.
        events.map((data) => ({
          name: 'event',
          data,
          opts: { jobId: `e-${data.id.replaceAll(':', '_')}` },
        })),
      );
      await withTimeout(
        added.then(() => undefined),
        ADD_TIMEOUT_MS,
      );
    },
    // BullMQ applies the ages above only when another event completes or fails.
    clean: async () => {
      await queue.clean(REMEMBER_SECONDS * 1_000, 1_000, 'completed');
      await queue.clean(KEEP_FAILED_SECONDS * 1_000, 1_000, 'failed');
    },
    close: () => queue.close(),
  };
}

/** Works through the queue. An event whose handler throws is tried three times in all. */
export function startInboundWorker(
  redisUrl: string,
  logger: Logger,
  handle: (event: InboundEvent) => Promise<void>,
): { close: () => Promise<void> } {
  const worker = new Worker<InboundEvent>(QUEUE, (job) => handle(job.data), {
    connection: { url: redisUrl, maxRetriesPerRequest: null },
    concurrency: 20,
  });
  worker.on('error', (err) => {
    logger.warn({ err }, 'inbound worker error');
  });
  worker.on('failed', (job, err) => {
    logger.error(
      { err, eventId: job?.data.id, attempt: job?.attemptsMade },
      'inbound event failed',
    );
  });
  return { close: () => worker.close() };
}
