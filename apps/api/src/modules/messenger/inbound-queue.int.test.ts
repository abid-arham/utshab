import { createHmac } from 'node:crypto';
import { Queue } from 'bullmq';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../http/app.js';
import { createLogger } from '../../logger.js';
import { startRedis, type TestRedis } from '../../test/containers.js';
import type { InboundEvent } from './events.js';
import { createInboundQueue, startInboundWorker, type InboundQueue } from './inbound-queue.js';
import { registerMessengerWebhook } from './webhook.js';

const logger = createLogger({ logLevel: 'fatal', nodeEnv: 'test' });

function post(queue: InboundQueue, body: object) {
  const app = createApp({
    logger,
    version: 'test',
    readinessChecks: {},
    registerRoutes: (a) => {
      registerMessengerWebhook(a, { verifyToken: 't', appSecret: 's', onEvents: queue.add });
    },
  });
  const text = JSON.stringify(body);
  return request(app)
    .post('/webhooks/messenger')
    .set('Content-Type', 'application/json')
    .set('X-Hub-Signature-256', `sha256=${createHmac('sha256', 's').update(text).digest('hex')}`)
    .send(text);
}

const message = (mid: string) => ({
  object: 'page',
  entry: [{ messaging: [{ sender: { id: '42' }, timestamp: 1, message: { mid, text: 'hi' } }] }],
});

describe('inbound queue', () => {
  let redis: TestRedis;
  let queue: InboundQueue;
  let worker: ReturnType<typeof startInboundWorker> | undefined;

  beforeAll(async () => {
    redis = await startRedis();
    queue = createInboundQueue(redis.url, logger);
    await vi.waitFor(() => queue.add([]), 5_000);
  });
  afterEach(async () => {
    await worker?.close();
    worker = undefined;
  });
  afterAll(async () => {
    await queue.close();
    await redis.stop();
  });

  it('handles an event once, however often Meta sends it', async () => {
    const handled: InboundEvent[] = [];
    worker = startInboundWorker(redis.url, logger, (event) => {
      handled.push(event);
      return Promise.resolve();
    });
    await Promise.all([post(queue, message('m:1')).expect(200), post(queue, message('m:1'))]);
    await vi.waitFor(() => {
      expect(handled).toHaveLength(1);
    }, 5_000);

    // Sent again after it was handled. The next event shows the queue has moved past it.
    await post(queue, message('m:1')).expect(200);
    await post(queue, message('m:2')).expect(200);
    await vi.waitFor(() => {
      expect(handled.map((e) => e.id)).toEqual(['m:1', 'm:2']);
    }, 5_000);
  });

  it('answers Meta before the work is done', async () => {
    await post(queue, message('waiting')).expect(200); // no worker is running
    const handled = vi.fn(() => Promise.resolve());
    worker = startInboundWorker(redis.url, logger, handled);
    await vi.waitFor(() => {
      expect(handled).toHaveBeenCalledOnce();
    }, 5_000);
  });

  it('tries again when handling fails', async () => {
    const handled = vi.fn(() => Promise.resolve()).mockRejectedValueOnce(new Error('blip'));
    worker = startInboundWorker(redis.url, logger, handled);
    await queue.add([{ id: 'flaky', senderId: '42', sentAt: 1 }]);
    await vi.waitFor(() => {
      expect(handled).toHaveBeenCalledTimes(2);
    }, 10_000);
  });

  it('deletes events once they are too old to keep', async () => {
    const jobs = new Queue('messenger-inbound', { connection: { url: redis.url } });
    worker = startInboundWorker(redis.url, logger, (event) =>
      event.id === 'broken' ? Promise.reject(new Error('broken')) : Promise.resolve(),
    );
    await jobs.add('event', { id: 'fine' }, { jobId: 'fine' });
    await jobs.add('event', { id: 'broken' }, { jobId: 'broken' });
    await vi.waitFor(async () => {
      expect(await (await jobs.getJob('fine'))?.getState()).toBe('completed');
      expect(await (await jobs.getJob('broken'))?.getState()).toBe('failed');
    }, 5_000);
    const kept = async () => [!!(await jobs.getJob('fine')), !!(await jobs.getJob('broken'))];

    const day = 24 * 60 * 60 * 1_000;
    const clock = vi.spyOn(Date, 'now');
    const start = Date.now();
    clock.mockReturnValue(start + 0.9 * day);
    await queue.clean();
    expect(await kept()).toEqual([true, true]);
    clock.mockReturnValue(start + 1.1 * day);
    await queue.clean();
    expect(await kept()).toEqual([false, true]);
    clock.mockReturnValue(start + 6.1 * day);
    await queue.clean();
    expect(await kept()).toEqual([false, false]);
    clock.mockRestore();
    await jobs.close();
  });

  it('answers 500 when Redis is down, so that Meta sends the event again', async () => {
    const offline = createInboundQueue('redis://127.0.0.1:1', logger);
    await post(offline, message('lost?')).expect(500);
    await offline.close();
  });
});
