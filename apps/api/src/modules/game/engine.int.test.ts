import { eq } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { answers, games, plays, questions } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { getOrCreatePlayer } from '../players/players.js';
import { createQuestionSet } from '../questions/questions.js';
import { getStarBalance } from '../stars/stars.js';
import { answerQuestion, startPlay, type Step } from './engine.js';

const opensAt = new Date('2027-01-10T21:00:00+06:00');
const closesAt = new Date('2027-01-11T00:00:00+06:00');
const at = (seconds: number) => new Date(opensAt.getTime() + seconds * 1_000);

/** In every test question the right option is number 2, labelled "ঠিক". */
const RIGHT = 2;
const WRONG = 0;

describe('game engine', () => {
  let postgres: TestPostgres;
  let pool: Pool;
  let db: NodePgDatabase;
  let questionSetId: number;
  let players = 0;

  beforeAll(async () => {
    postgres = await startPostgres();
    pool = createPool(postgres.url);
    db = drizzle(pool);
    await runMigrations(pool);
    const rows = await db
      .insert(questions)
      .values(
        Array.from({ length: 10 }, (_, i) => ({
          text: `প্রশ্ন ${String(i)}`,
          options: ['ক', 'খ', 'ঠিক', 'ঘ'] as [string, string, string, string],
          answer: RIGHT,
          topic: 'general' as const,
          difficulty: 1,
          sourceUrl: 'https://example.com',
          status: 'reviewed' as const,
        })),
      )
      .returning();
    questionSetId = await createQuestionSet(
      db,
      'রাত ৯টার কুইজ',
      rows.map((q) => q.id),
    );
  });

  afterAll(async () => {
    await pool.end();
    await postgres.stop();
  });

  const newPlayer = async () => (await getOrCreatePlayer(db, `p${String(players++)}`)).id;

  async function newGame(): Promise<number> {
    const [game] = await db
      .insert(games)
      .values({ kind: 'show', questionSetId, opensAt, closesAt })
      .returning();
    if (!game) throw new Error('no game');
    return game.id;
  }

  function question(step: Step) {
    if (step.kind !== 'question') throw new Error(`expected a question, got ${step.kind}`);
    return step;
  }

  /** Starts a new game for a new player, one second after it opens. */
  async function begin() {
    const [gameId, playerId] = [await newGame(), await newPlayer()];
    const first = question(await startPlay(db, gameId, playerId, at(1)));
    return { gameId, playerId, playId: first.playId, first };
  }

  it('plays ten questions, says what was right, and pays the stars once', async () => {
    const { gameId, playerId, playId, first } = await begin();
    let step: Step = first;
    let clock = 1;
    for (let i = 0; i < 10; i++) {
      expect(question(step)).toMatchObject({ position: i, total: 10, text: `প্রশ্ন ${String(i)}` });
      clock += 6; // one star lost for speed
      const choice = i < 7 ? RIGHT : WRONG;
      const answered = await answerQuestion(
        db,
        { playId, playerId, position: i, choice },
        at(clock),
      );
      expect(answered.result).toEqual({ correct: i < 7, rightOption: 'ঠিক' });
      step = answered.next;
    }
    const finished = { kind: 'finished', playId, correct: 7, total: 10, stars: 7 * 14 };
    expect(step).toEqual(finished);
    expect(await getStarBalance(db, playerId)).toBe(98);

    // Starting again, or tapping an old button, shows the same result and pays nothing more.
    expect(await startPlay(db, gameId, playerId, at(500))).toEqual(finished);
    expect(
      await answerQuestion(db, { playId, playerId, position: 9, choice: RIGHT }, at(501)),
    ).toEqual({ result: null, next: finished });
    expect(await getStarBalance(db, playerId)).toBe(98);
  });

  it('resumes at the waiting question without resetting its clock', async () => {
    const { gameId, playerId, playId, first } = await begin();
    expect(await startPlay(db, gameId, playerId, at(60))).toEqual(first);
    await answerQuestion(db, { playId, playerId, position: 0, choice: RIGHT }, at(61));
    const [row] = await db.select().from(answers).where(eq(answers.playId, playId));
    expect(row).toMatchObject({ askedAt: at(1), answeredAt: at(61) });
  });

  it('ignores buttons from other questions and repeats the current one', async () => {
    const { playerId, playId } = await begin();
    const tap = (position: number, choice: number) =>
      answerQuestion(db, { playId, playerId, position, choice }, at(5));
    const { next } = await tap(0, WRONG);
    expect(await tap(0, RIGHT)).toEqual({ result: null, next });
    expect(await tap(7, RIGHT)).toEqual({ result: null, next });
    expect(await tap(99, RIGHT)).toEqual({ result: null, next });
  });

  it('counts one of several simultaneous taps', async () => {
    const { gameId, playerId, playId } = await begin();
    const taps = await Promise.all(
      Array.from({ length: 5 }, () =>
        answerQuestion(db, { playId, playerId, position: 0, choice: RIGHT }, at(5)),
      ),
    );
    expect(taps.filter((t) => t.result !== null)).toHaveLength(1);
    expect(question(await startPlay(db, gameId, playerId, at(6))).position).toBe(1);
  });

  it('starts one play when start is tapped many times at once', async () => {
    const [gameId, playerId] = [await newGame(), await newPlayer()];
    const steps = await Promise.all(
      Array.from({ length: 5 }, () => startPlay(db, gameId, playerId, at(1))),
    );
    for (const step of steps) expect(step).toEqual(steps[0]);
    expect(await db.$count(plays, eq(plays.gameId, gameId))).toBe(1);
  });

  it('is closed before it opens and from the moment it closes', async () => {
    const [gameId, playerId] = [await newGame(), await newPlayer()];
    expect(await startPlay(db, gameId, playerId, at(-1))).toEqual({ kind: 'closed' });
    expect(await startPlay(db, gameId, playerId, closesAt)).toEqual({ kind: 'closed' });
    expect(await db.$count(plays, eq(plays.gameId, gameId))).toBe(0);
  });

  it('ends an unfinished play when the game closes, and keeps the stars earned so far', async () => {
    const { playerId, playId } = await begin();
    await answerQuestion(db, { playId, playerId, position: 0, choice: RIGHT }, at(2));
    const late = await answerQuestion(
      db,
      { playId, playerId, position: 1, choice: RIGHT },
      closesAt,
    );
    expect(late).toEqual({
      result: null,
      next: { kind: 'finished', playId, correct: 1, total: 10, stars: 15 },
    });
    expect(await getStarBalance(db, playerId)).toBe(15);
  });

  it('shuffles options differently between plays, and always offers all four', async () => {
    const orders = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const { options } = (await begin()).first;
      expect(options.map((o) => o.choice).sort()).toEqual([0, 1, 2, 3]);
      expect(options.find((o) => o.choice === RIGHT)?.label).toBe('ঠিক');
      orders.add(options.map((o) => o.choice).join(''));
    }
    expect(orders.size).toBeGreaterThan(3);
  });

  it("refuses to answer in another player's game", async () => {
    const { playId } = await begin();
    const playerId = await newPlayer();
    await expect(
      answerQuestion(db, { playId, playerId, position: 0, choice: RIGHT }, at(2)),
    ).rejects.toThrow('no such play');
  });
});
