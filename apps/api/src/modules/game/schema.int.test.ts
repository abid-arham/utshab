import { and, eq } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { answers, games, plays, questions } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { getOrCreatePlayer } from '../players/players.js';
import { createQuestionSet } from '../questions/questions.js';

const opensAt = new Date('2027-01-10T21:00:00+06:00');
const closesAt = new Date('2027-01-11T00:00:00+06:00');

describe('games, plays and answers', () => {
  let postgres: TestPostgres;
  let pool: Pool;
  let db: NodePgDatabase;
  let questionId: number;
  let questionSetId: number;
  let playerId: number;

  beforeAll(async () => {
    postgres = await startPostgres();
    pool = createPool(postgres.url);
    db = drizzle(pool);
    await runMigrations(pool);
    const [question] = await db
      .insert(questions)
      .values({
        text: 'প্রশ্ন?',
        options: ['ক', 'খ', 'গ', 'ঘ'],
        answer: 0,
        topic: 'general',
        difficulty: 1,
        sourceUrl: 'https://example.com',
        status: 'reviewed',
      })
      .returning();
    if (!question) throw new Error('no question');
    questionId = question.id;
    questionSetId = await createQuestionSet(db, 'রাত ৯টার কুইজ', [questionId]);
    playerId = (await getOrCreatePlayer(db, 'player')).id;
  });

  afterAll(async () => {
    await pool.end();
    await postgres.stop();
  });

  async function addGame(change: Partial<typeof games.$inferInsert> = {}): Promise<number> {
    const [game] = await db
      .insert(games)
      .values({ kind: 'practice', questionSetId, opensAt, closesAt, ...change })
      .returning();
    if (!game) throw new Error('no game');
    return game.id;
  }

  async function addPlay(change: Partial<typeof plays.$inferInsert> = {}): Promise<number> {
    const [play] = await db
      .insert(plays)
      .values({ gameId: await addGame(), playerId, ...change })
      .returning();
    if (!play) throw new Error('no play');
    return play.id;
  }

  async function ask(change: Partial<typeof answers.$inferInsert> = {}) {
    const [answer] = await db
      .insert(answers)
      .values({ playId: await addPlay(), position: 0, questionId, ...change })
      .returning();
    if (!answer) throw new Error('no answer');
    return answer;
  }

  it('keeps the window of a show as exact moments', async () => {
    const id = await addGame({ kind: 'show' });
    const [game] = await db.select().from(games).where(eq(games.id, id));
    expect(game).toMatchObject({ kind: 'show', opensAt, closesAt });
  });

  it('lets a practice pack stay open with no closing time', async () => {
    await expect(addGame({ kind: 'practice', closesAt: null })).resolves.toBeTypeOf('number');
  });

  it.each<[string, Partial<typeof games.$inferInsert>]>([
    ['a show with no closing time', { kind: 'show', closesAt: null }],
    ['a window that closes as it opens', { closesAt: opensAt }],
    ['a window that closes before it opens', { opensAt: closesAt, closesAt: opensAt }],
  ])('rejects %s', async (_case, change) => {
    await expect(addGame(change)).rejects.toMatchObject({
      cause: { constraint: 'games_window_valid' },
    });
  });

  it('allows one play per player per game, even when they tap start many times', async () => {
    const gameId = await addGame();
    const starts = await Promise.allSettled(
      Array.from({ length: 5 }, () => addPlay({ gameId, playerId })),
    );
    expect(starts.filter((s) => s.status === 'fulfilled')).toHaveLength(1);

    const other = await getOrCreatePlayer(db, 'other');
    await expect(addPlay({ gameId, playerId: other.id })).resolves.toBeTypeOf('number');
  });

  it('stamps the start and the question with the database clock', async () => {
    const [clock] = (await pool.query<{ now: Date }>('select now()')).rows;
    const answer = await ask();
    const [play] = await db.select().from(plays).where(eq(plays.id, answer.playId));
    expect(play?.startedAt.getTime()).toBeGreaterThanOrEqual(clock?.now.getTime() ?? Infinity);
    expect(answer.askedAt.getTime()).toBeGreaterThanOrEqual(play?.startedAt.getTime() ?? Infinity);
    expect(play?.finishedAt).toBeNull();
    expect(answer).toMatchObject({ answeredAt: null, choice: null });
  });

  it('records an answer to a question that was asked', async () => {
    const { playId, askedAt } = await ask();
    const answeredAt = new Date(askedAt.getTime() + 2_500);
    const [answer] = await db
      .update(answers)
      .set({ choice: 3, answeredAt })
      .where(and(eq(answers.playId, playId), eq(answers.position, 0)))
      .returning();
    expect(answer).toMatchObject({ choice: 3, answeredAt, askedAt });
  });

  const askedAt = opensAt;
  const later = closesAt;
  it.each<[string, Partial<typeof answers.$inferInsert>, string]>([
    ['a choice with no time', { choice: 1 }, 'answers_answered_together'],
    ['a time with no choice', { askedAt, answeredAt: later }, 'answers_answered_together'],
    ['an unknown option', { askedAt, answeredAt: later, choice: 4 }, 'answers_choice_valid'],
    [
      'an answer from before the question',
      { askedAt: later, answeredAt: askedAt, choice: 1 },
      'answers_time_valid',
    ],
  ])('rejects %s', async (_case, change, constraint) => {
    await expect(ask(change)).rejects.toMatchObject({ cause: { constraint } });
  });

  it('asks each question, and fills each position, once per play', async () => {
    const { playId } = await ask();
    await expect(ask({ playId, position: 0 })).rejects.toThrow();
    await expect(ask({ playId, position: 1 })).rejects.toMatchObject({
      cause: { constraint: 'answers_play_id_question_id_unique' },
    });
  });

  it('rejects a play that finishes before it starts', async () => {
    await expect(addPlay({ startedAt: closesAt, finishedAt: opensAt })).rejects.toMatchObject({
      cause: { constraint: 'plays_time_valid' },
    });
  });
});
