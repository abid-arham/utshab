import { eq } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { games, questions } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { getSetQuestions } from '../questions/questions.js';
import { countUnusedQuestions, planPracticePack, planShow } from './planning.js';
import type { Topic } from './practice.js';

const now = new Date('2027-02-01T12:00:00+06:00');

describe('planning', () => {
  let postgres: TestPostgres;
  let pool: Pool;
  let db: NodePgDatabase;

  beforeAll(async () => {
    postgres = await startPostgres();
    pool = createPool(postgres.url);
    db = drizzle(pool);
    await runMigrations(pool);
  });

  afterAll(async () => {
    await pool.end();
    await postgres.stop();
  });

  const add = (count: number, topic: Topic, status: 'draft' | 'reviewed' = 'reviewed') =>
    db.insert(questions).values(
      Array.from({ length: count }, (_, i) => ({
        text: `${topic} ${String(i)}?`,
        options: ['ক', 'খ', 'গ', 'ঘ'] as [string, string, string, string],
        answer: 0,
        topic,
        difficulty: 3 - (i % 3),
        sourceUrl: 'https://example.com',
        status,
      })),
    );

  // These run in order, using up the same questions.
  it('refuses when there are too few reviewed questions, and saves nothing', async () => {
    await add(9, 'cricket');
    await add(20, 'science', 'draft');
    await expect(planShow(db, { day: '2027-02-09' }, now)).rejects.toThrow('there are 9');
    await expect(planPracticePack(db, 'science')).rejects.toThrow('about science');
    expect(await db.select().from(games)).toEqual([]);
  });

  it('plans a show that mixes topics and starts with the easiest questions', async () => {
    await add(9, 'bangladesh');
    await add(9, 'literature');
    const picked = await planShow(db, { day: '2027-02-09', ramadan: true }, now);
    const count = (topic: Topic) => picked.filter((q) => q.topic === topic).length;
    expect([count('cricket'), count('bangladesh'), count('literature')].sort()).toEqual([3, 3, 4]);
    const levels = picked.map((q) => q.difficulty);
    expect(levels).toEqual([...levels].sort());

    const [game] = await db.select().from(games).where(eq(games.kind, 'show'));
    expect(game?.opensAt).toEqual(new Date('2027-02-09T22:30:00+06:00'));
    expect(await getSetQuestions(db, game?.questionSetId ?? 0)).toEqual(picked);
    expect(await countUnusedQuestions(db)).toBe(17);
  });

  it('never uses a question twice, even when two shows are planned at once', async () => {
    await add(3, 'general');
    const [a, b] = await Promise.all([
      planShow(db, { day: '2027-02-10' }, now),
      planShow(db, { day: '2027-02-11' }, now),
    ]);
    expect(new Set([...a, ...b].map((q) => q.id)).size).toBe(20);
    expect(await countUnusedQuestions(db)).toBe(0);
  });

  it.each([
    ['2027-02-09', 'already has a show'],
    ['2027-01-31', 'in the past'],
    ['2027-02-30', 'not a date'],
    ['tomorrow', 'not a date'],
  ])('refuses %s: %s', async (day, message) => {
    if ((await countUnusedQuestions(db)) < 10) await add(10, 'job_exam');
    await expect(planShow(db, { day }, now)).rejects.toThrow(message);
    expect(await countUnusedQuestions(db)).toBe(10);
  });

  it('publishes a practice pack on one topic', async () => {
    const picked = await planPracticePack(db, 'job_exam', now);
    expect(picked.map((q) => q.topic)).toEqual(Array(7).fill('job_exam'));
    const [game] = await db.select().from(games).where(eq(games.kind, 'practice'));
    expect(game).toMatchObject({ opensAt: now, closesAt: null });
  });
});
