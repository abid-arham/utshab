import { readFile } from 'node:fs/promises';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { questions } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { createPracticePack, type Topic } from '../game/practice.js';
import type { OutboundMessage } from './client.js';
import { respond } from './conversation.js';

const now = new Date('2027-01-10T12:00:00+06:00');
const tomorrow = new Date('2027-01-11T00:00:00+06:00');

describe('practice packs in chat', () => {
  let postgres: TestPostgres;
  let pool: Pool;
  let db: NodePgDatabase;
  let questionIds: number[];

  beforeAll(async () => {
    postgres = await startPostgres();
    pool = createPool(postgres.url);
    db = drizzle(pool);
    await runMigrations(pool);
    const rows = await db
      .insert(questions)
      .values(
        Array.from({ length: 7 }, (_, i) => ({
          text: `প্রশ্ন নম্বর ${String(i)}?`,
          options: ['ঠিক', 'ভুল ক', 'ভুল খ', 'ভুল গ'] as [string, string, string, string],
          answer: 0,
          topic: 'cricket' as const,
          difficulty: 1,
          sourceUrl: 'https://example.com',
          status: 'reviewed' as const,
        })),
      )
      .returning();
    questionIds = rows.map((q) => q.id);
  });

  afterAll(async () => {
    await pool.end();
    await postgres.stop();
  });

  const addPack = (topic: Topic, opensAt = new Date(0)) =>
    createPracticePack(db, { name: topic, topic, questionIds, opensAt });
  const send = (payload: string, time = now) =>
    respond(db, { id: 'e', senderId: 'player', sentAt: 0, payload }, time);
  const titles = (message: OutboundMessage) => message.buttons?.map((b) => b.title);

  /** Answers every question correctly, and returns the last message. */
  async function playThrough(first: OutboundMessage, time = now): Promise<OutboundMessage> {
    let message = first;
    for (let i = 0; i < 7; i++) {
      const right = message.buttons?.find((b) => b.title === 'ঠিক');
      if (!right) throw new Error(`not a question: ${message.text}`);
      message = await send(right.payload, time);
    }
    return message;
  }

  // These run in order: each builds on the packs already played.
  it('says so when there are no packs, or none are open yet', async () => {
    await send('district:bogura');
    await addPack('science', tomorrow);
    expect((await send('practice')).text).toBe('এখন নতুন কোনো অনুশীলন নেই। পরে আবার আসুন।');
  });

  it('plays the seven questions of the chosen theme', async () => {
    await addPack('cricket');
    await addPack('islam');
    const themes = await send('practice');
    expect(titles(themes)).toEqual(['ক্রিকেট', 'ইসলাম']);
    const first = await send('practice:cricket');
    expect(first.text).toMatch(/^প্রশ্ন ১\/৭/);
    expect(await send('practice:cricket')).toEqual(first); // picks it up again
    expect((await playThrough(first)).text).toContain('ফলাফল: ৭টির মধ্যে ৭টি সঠিক।');
  });

  it('never offers a finished pack again, and moves on to the next', async () => {
    expect(titles(await send('practice'))).toEqual(['ইসলাম']);
    expect(titles(await send('practice:cricket'))).toEqual(['ইসলাম']); // an old button
    await addPack('cricket');
    expect(titles(await send('practice'))).toEqual(['ক্রিকেট', 'ইসলাম']);
  });

  it('stops after four packs in a day, until midnight', async () => {
    for (const topic of ['cricket', 'islam']) await playThrough(await send(`practice:${topic}`));
    await addPack('literature');
    await playThrough(await send('practice:literature'));
    await addPack('general');
    expect((await send('practice:general')).text).toContain('কাল আবার আসুন!');
    expect((await send('practice:general', tomorrow)).text).toMatch(/^প্রশ্ন ১\/৭/);
  });

  it('ends the trial after the fifth game, and then only says goodbye', async () => {
    const goodbye = { text: 'আপনার ফ্রি খেলা শেষ। খেলার জন্য ধন্যবাদ!' };
    // The fifth pack is still going, so it can be finished.
    const waiting = await send('menu', tomorrow);
    expect(waiting.text).toMatch(/^প্রশ্ন ১\/৭/);
    const end = await playThrough(waiting, tomorrow);
    expect(end.text).toMatch(/ফলাফল: ৭টির মধ্যে ৭টি সঠিক।.*\n.*নম্বরে।\n\nআপনার ফ্রি খেলা শেষ।/);
    expect(end.buttons).toBeUndefined();
    for (const tap of ['play', 'practice', 'practice:science', 'menu', 'stars', 'help', 'hi']) {
      expect(await send(tap, tomorrow)).toEqual(goodbye);
    }
    // Privacy still works.
    expect((await send('delete', tomorrow)).text).toContain('মুছে দেব?');
  });

  it('never mentions payment or links to the website', async () => {
    const source = await readFile(new URL('./conversation.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/৳|টাকা|বিকাশ|bkash|সাবস্ক্রাইব|সাবস্ক্রিপশন|পেমেন্ট|https?:|www\./i);
  });

  it('refuses a pack that does not have seven questions', async () => {
    await expect(
      createPracticePack(db, { name: 'ছোট', topic: 'cricket', questionIds: questionIds.slice(1) }),
    ).rejects.toThrow('needs 7 questions');
  });
});
