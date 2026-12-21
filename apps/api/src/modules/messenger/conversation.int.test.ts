import { createHmac } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPool } from '../../db.js';
import { createApp } from '../../http/app.js';
import { createLogger } from '../../logger.js';
import { runMigrations } from '../../migrations.js';
import { players } from '../../schema.js';
import {
  startPostgres,
  startRedis,
  type TestPostgres,
  type TestRedis,
} from '../../test/containers.js';
import { startFakeMeta, type FakeMeta } from '../../test/fake-meta.js';
import { getOrCreatePlayer } from '../players/players.js';
import { getStarBalance } from '../stars/stars.js';
import { createMessengerClient } from './client.js';
import { respond } from './conversation.js';
import { createInboundQueue, startInboundWorker } from './inbound-queue.js';
import { registerMessengerWebhook } from './webhook.js';

const logger = createLogger({ logLevel: 'fatal', nodeEnv: 'test' });

describe('conversation', () => {
  let postgres: TestPostgres;
  let redis: TestRedis;
  let meta: FakeMeta;
  let pool: Pool;
  let db: NodePgDatabase;
  let events = 0;

  beforeAll(async () => {
    [postgres, redis, meta] = await Promise.all([startPostgres(), startRedis(), startFakeMeta()]);
    pool = createPool(postgres.url);
    db = drizzle(pool);
    await runMigrations(pool);
  });

  afterAll(async () => {
    await pool.end();
    await Promise.all([postgres.stop(), redis.stop(), meta.stop()]);
  });

  const say = (senderId: string, text: string) =>
    respond(db, { id: String(events++), senderId, sentAt: 0, text });

  /** What the bot replies when this person taps a button, or types when there is no payload. */
  const reply = (senderId: string, payload?: string) =>
    respond(db, {
      id: String(events++),
      senderId,
      sentAt: 0,
      ...(payload === undefined ? { text: 'হ্যালো' } : { payload }),
    });

  it('welcomes a new player through the webhook, the queue and the Send API', async () => {
    const queue = createInboundQueue(redis.url, logger);
    const send = createMessengerClient({ pageToken: 'token', graphUrl: meta.url });
    const worker = startInboundWorker(redis.url, logger, async (event) => {
      await send(event.senderId, await respond(db, event));
    });
    const app = createApp({
      logger,
      version: 'test',
      readinessChecks: {},
      registerRoutes: (a) => {
        registerMessengerWebhook(a, { verifyToken: 't', appSecret: 's', onEvents: queue.add });
      },
    });
    /** Sends one signed event, and returns the buttons on the reply. */
    async function tap(message: object) {
      const body = JSON.stringify({
        object: 'page',
        entry: [
          {
            messaging: [
              {
                sender: { id: '42' },
                timestamp: 1,
                message: { mid: `e${String(events++)}`, ...message },
              },
            ],
          },
        ],
      });
      const before = meta.sent.length;
      await request(app)
        .post('/webhooks/messenger')
        .set('Content-Type', 'application/json')
        .set(
          'X-Hub-Signature-256',
          `sha256=${createHmac('sha256', 's').update(body).digest('hex')}`,
        )
        .send(body)
        .expect(200);
      await vi.waitFor(() => {
        expect(meta.sent).toHaveLength(before + 1);
      }, 5_000);
      const last = meta.sent.at(-1);
      expect(last?.recipient.id).toBe('42');
      return { text: last?.message.text ?? '', buttons: last?.message.quick_replies ?? [] };
    }
    const press = (from: { buttons: { title: string; payload: string }[] }, title: string) => {
      const button = from.buttons.find((b) => b.title === title);
      if (!button) throw new Error(`no button ${title}`);
      return tap({ text: title, quick_reply: { payload: button.payload } });
    };

    const welcome = await tap({ text: 'খেলব' });
    expect(welcome.text).toContain('স্বাগতম');
    expect(welcome.buttons).toHaveLength(8);
    const division = await press(welcome, 'ঢাকা');
    expect(division.buttons).toHaveLength(13);
    const joined = await press(division, 'গাজীপুর');
    expect(joined.text).toContain('আপনার জেলা গাজীপুর। উপহার হিসেবে ৩০০ ⭐ পেলেন!');
    expect((await press(joined, 'আমার ⭐')).text).toBe('আপনার মোট ⭐: ৩০০');

    const player = await getOrCreatePlayer(db, '42');
    expect(player.districtId).toBe('gazipur');
    expect(await getStarBalance(db, player.id)).toBe(300);
    await Promise.all([worker.close(), queue.close()]);
  });

  it('starts again from the divisions when the player types, or taps something unknown', async () => {
    const welcome = await reply('lost');
    await reply('lost', 'division:খুলনা');
    expect(await reply('lost')).toEqual(welcome);
    expect(await reply('lost', 'division:nowhere')).toEqual(welcome);
    expect(await reply('lost', 'district:nowhere')).toEqual(welcome);
    expect(await reply('lost', '')).toEqual(welcome);
  });

  it('keeps the first district and gives one bonus, even for simultaneous or later taps', async () => {
    await Promise.all([reply('eager', 'district:bogura'), reply('eager', 'district:bogura')]);
    await reply('eager', 'district:dhaka');
    const player = await getOrCreatePlayer(db, 'eager');
    expect(player.districtId).toBe('bogura');
    expect(await getStarBalance(db, player.id)).toBe(300);
  });

  describe('privacy', () => {
    it('asks for consent before joining, and records when it was given', async () => {
      expect((await reply('private')).text).toContain('রাজি থাকলে');
      expect((await getOrCreatePlayer(db, 'private')).privacyAcceptedAt).toBeNull();
      expect((await say('private', 'গোপনীয়তা')).text).toContain('আমরা রাখি');
      await reply('private', 'district:bogura');
      expect((await getOrCreatePlayer(db, 'private')).privacyAcceptedAt).toBeInstanceOf(Date);
    });

    it('forgets who the player was after they confirm, and keeps their stars', async () => {
      await reply('leaver', 'district:bogura');
      const before = await getOrCreatePlayer(db, 'leaver');
      const asked = await say('leaver', 'মুছে দিন');
      expect(asked.buttons?.map((b) => b.payload)).toEqual(['delete:yes', 'menu']);
      expect(await getOrCreatePlayer(db, 'leaver')).toEqual(before); // nothing happens yet

      expect((await reply('leaver', 'delete:yes')).text).toContain('মুছে দেওয়া হয়েছে');
      const [after] = await db.select().from(players).where(eq(players.id, before.id));
      expect(after).toMatchObject({ districtId: 'bogura', displayName: null });
      expect(JSON.stringify(after)).not.toContain('leaver');
      expect(after?.privacyAcceptedAt).toBeNull();
      expect(await getStarBalance(db, before.id)).toBe(300);

      // Writing again starts from the beginning, as someone new.
      expect((await reply('leaver')).text).toContain('স্বাগতম');
      expect((await getOrCreatePlayer(db, 'leaver')).id).not.toBe(before.id);
    });
  });

  describe('keywords', () => {
    beforeAll(() => reply('typist', 'district:sylhet'));

    it.each([
      ['মেনু', 'কী করতে চান?'],
      ['স্টার', 'আপনার মোট ⭐: ৩০০'],
      ['সাহায্য', 'সঠিক উত্তরে ১০ ⭐'],
      // The same word typed with a separate mark, a capital letter or extra spaces.
      ['সাহায্য'.normalize('NFD'), 'সঠিক উত্তরে ১০ ⭐'],
      [' Stars ', 'আপনার মোট ⭐: ৩০০'],
      ['যা খুশি', 'কী করতে চান?'],
      ['constructor', 'কী করতে চান?'],
      ['', 'কী করতে চান?'],
    ])('answers "%s"', async (text, expected) => {
      const { text: answer, buttons } = await say('typist', text);
      expect(answer).toContain(expected);
      expect(buttons?.map((b) => b.payload)).toEqual([
        'play',
        'practice',
        'stars',
        'league',
        'help',
      ]);
    });

    it('shows the menu for a sticker or an old button', async () => {
      expect((await respond(db, { id: 's', senderId: 'typist', sentAt: 0 })).text).toBe(
        'কী করতে চান?',
      );
      expect((await reply('typist', 'district:dhaka')).text).toBe('কী করতে চান?');
    });
  });
});
