import { eq } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { answers, games, plays, questions, starLedger } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { getOrCreatePlayer } from '../players/players.js';
import { createQuestionSet } from '../questions/questions.js';
import { getStarBalance } from '../stars/stars.js';
import { answerQuestion, finishClosedPlays, startPlay, type Step } from './engine.js';
import { findOpenShow, scheduleShow } from './schedule.js';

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

  // Practice games by default, because there can be only one show a night.
  async function newGame(kind: 'show' | 'practice' = 'practice'): Promise<number> {
    const [game] = await db
      .insert(games)
      .values({ kind, questionSetId, opensAt, closesAt })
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
      expect(answered?.result).toEqual({ correct: i < 7, rightOption: 'ঠিক' });
      if (!answered) throw new Error('no such play');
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

  it('times an answer by the tap, but never before the question or after now', async () => {
    for (const [tapped, counted] of [
      [3, 3], // delivered 60 seconds late
      [-100, 1],
      [999, 63],
    ] as const) {
      const { playerId, playId } = await begin();
      const answer = { playId, playerId, position: 0, choice: RIGHT };
      await answerQuestion(db, { ...answer, tappedAt: at(tapped).getTime() }, at(63));
      const [row] = await db.select().from(answers).where(eq(answers.playId, playId));
      expect(row).toMatchObject({ askedAt: at(1), answeredAt: at(counted) });
    }
  });

  it('ignores buttons from other questions and repeats the current one', async () => {
    const { playerId, playId } = await begin();
    const tap = (position: number, choice: number) =>
      answerQuestion(db, { playId, playerId, position, choice }, at(5));
    const next = (await tap(0, WRONG))?.next;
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
    expect(taps.filter((t) => t?.result)).toHaveLength(1);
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

  it('allows four practice packs a day in Dhaka, even when they start at once', async () => {
    const playerId = await newPlayer();
    const packs = await Promise.all(Array.from({ length: 6 }, () => newGame()));
    const steps = await Promise.all(packs.map((id) => startPlay(db, id, playerId, at(1))));
    expect(steps.filter((s) => s.kind === 'question')).toHaveLength(4);
    expect(steps.filter((s) => s.kind === 'limit')).toHaveLength(2);

    // A pack that was already started can be picked up again, and the show is not limited.
    const started = packs[steps.findIndex((s) => s.kind === 'question')] ?? 0;
    expect((await startPlay(db, started, playerId, at(2))).kind).toBe('question');
    const show = await scheduleShow(db, { day: '2027-01-10', questionSetId });
    expect((await startPlay(db, show, playerId, at(3))).kind).toBe('question');
  });

  it('gives each player five free games, even when they start at once', async () => {
    const playerId = await newPlayer();
    const packs = await Promise.all(Array.from({ length: 4 }, () => newGame()));
    for (const id of packs) await startPlay(db, id, playerId, at(1));

    // The next day, so only the trial can stop these.
    const later = await db
      .insert(games)
      .values(
        Array.from({ length: 3 }, () => ({ kind: 'practice' as const, questionSetId, opensAt })),
      )
      .returning();
    const steps = await Promise.all(later.map((g) => startPlay(db, g.id, playerId, closesAt)));
    expect(steps.map((s) => s.kind).sort()).toEqual(['question', 'trial_over', 'trial_over']);

    // A game that already started can still be finished.
    const started = later[steps.findIndex((s) => s.kind === 'question')]?.id ?? 0;
    expect((await startPlay(db, started, playerId, closesAt)).kind).toBe('question');
  });

  it('finds the show only while it is open, and allows one a night', async () => {
    const id = await scheduleShow(db, { day: '2027-02-09', questionSetId, ramadan: true });
    const find = async (time: string) =>
      (await findOpenShow(db, new Date(`2027-02-${time}+06:00`)))?.id;
    expect(await find('09T22:29:59')).toBeUndefined();
    expect(await find('09T22:30:00')).toBe(id);
    expect(await find('09T23:59:59')).toBe(id);
    expect(await find('10T00:00:00')).toBeUndefined();
    await expect(scheduleShow(db, { day: '2027-02-09', questionSetId })).rejects.toMatchObject({
      cause: { constraint: 'games_one_show_a_night' },
    });
  });

  it('pays players who left before the game closed, once', async () => {
    const { playerId, playId } = await begin();
    await answerQuestion(db, { playId, playerId, position: 0, choice: RIGHT }, at(2));
    await finishClosedPlays(db, at(100));
    expect(await getStarBalance(db, playerId)).toBe(0); // still open

    expect(await finishClosedPlays(db, closesAt)).toBeGreaterThan(0);
    expect(await finishClosedPlays(db, closesAt)).toBe(0);
    expect(await getStarBalance(db, playerId)).toBe(15);
    const [play] = await db.select().from(plays).where(eq(plays.id, playId));
    expect(play?.finishedAt).toEqual(closesAt);
    // Paid after midnight, but it counts for the night of the game.
    const [entry] = await db.select().from(starLedger).where(eq(starLedger.playerId, playerId));
    expect(entry?.createdAt).toEqual(new Date(closesAt.getTime() - 1));
  });

  it("refuses to answer in another player's game", async () => {
    const { playId } = await begin();
    const playerId = await newPlayer();
    expect(
      await answerQuestion(db, { playId, playerId, position: 0, choice: RIGHT }, at(2)),
    ).toBeNull();
  });
});
