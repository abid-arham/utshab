import { createHash } from 'node:crypto';
import { and, asc, desc, eq, gt, gte, isNull, lte, or } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { answers, games, players, plays } from '../../schema.js';
import { getSetQuestions, type Question } from '../questions/questions.js';
import { addStars } from '../stars/stars.js';
import { dhakaDayStart } from './schedule.js';
import { scoreAnswer } from './scoring.js';

type Game = typeof games.$inferSelect;
type Play = typeof plays.$inferSelect;

/** Fair use: how many practice packs a player can start in one day, Dhaka time. */
const PRACTICE_PACKS_A_DAY = 4;

/** The free trial: shows and practice packs both count, from the moment they start. */
const TRIAL_GAMES = 5;

/** What the player should see next. */
export type Step =
  | {
      kind: 'question';
      playId: number;
      position: number;
      total: number;
      text: string;
      /** In this player's own order. Send `choice` back to `answerQuestion`. */
      options: { choice: number; label: string }[];
    }
  | { kind: 'finished'; playId: number; correct: number; total: number; stars: number }
  | { kind: 'closed' }
  /** The player has started all of today's practice packs. */
  | { kind: 'limit' }
  /** The free trial is used up. */
  | { kind: 'trial_over' };

export interface Answered {
  /** Null when the answer did not count: an old button, or the game had closed. */
  result: { correct: boolean; rightOption: string } | null;
  next: Step;
}

export function isOpen(game: Game, now: Date): boolean {
  return game.opensAt <= now && (game.closesAt === null || now < game.closesAt);
}

/** Starts a game, or picks it up where the player left off. A finished game returns its result. */
export async function startPlay(
  db: Db,
  gameId: number,
  playerId: number,
  now = new Date(),
): Promise<Step> {
  return db.transaction(async (tx) => {
    const [game] = await tx.select().from(games).where(eq(games.id, gameId));
    if (!game) throw new Error(`No game ${String(gameId)}`);
    if (!isOpen(game, now)) return { kind: 'closed' };
    // Locking the player makes simultaneous starts wait their turn, so none slips past the limit.
    await tx.select().from(players).where(eq(players.id, playerId)).for('no key update');
    const mine = and(eq(plays.gameId, gameId), eq(plays.playerId, playerId));
    let [play] = await tx.select().from(plays).where(mine).for('update');
    if (!play) {
      if (await trialOver(tx, playerId)) return { kind: 'trial_over' };
      if (game.kind === 'practice' && (await practiceLimitReached(tx, playerId, now))) {
        return { kind: 'limit' };
      }
      [play] = await tx.insert(plays).values({ gameId, playerId, startedAt: now }).returning();
    }
    if (!play) throw new Error('Postgres returned no play');
    return advance(tx, play, game, now);
  });
}

/** The question this player is in the middle of, in whichever game is still open. */
export async function resumePlay(db: Db, playerId: number, now = new Date()): Promise<Step | null> {
  const [play] = await db
    .select({ gameId: plays.gameId })
    .from(plays)
    .innerJoin(games, eq(games.id, plays.gameId))
    .where(
      and(
        eq(plays.playerId, playerId),
        isNull(plays.finishedAt),
        or(isNull(games.closesAt), gt(games.closesAt, now)),
      ),
    )
    .orderBy(desc(plays.id))
    .limit(1);
  return play ? startPlay(db, play.gameId, playerId, now) : null;
}

/**
 * Records an answer and returns the next step. An answer to any but the current
 * question is ignored. Returns null when the player has no such play.
 *
 * `tappedAt` is when the player tapped, in milliseconds since 1970, so that a slow
 * delivery doesn't cost them the speed bonus. It counts only between the time the
 * question was asked and `now`.
 */
export async function answerQuestion(
  db: Db,
  answer: {
    playId: number;
    playerId: number;
    position: number;
    choice: number;
    tappedAt?: number;
  },
  now = new Date(),
): Promise<Answered | null> {
  return db.transaction(async (tx) => {
    // Locking the play makes simultaneous taps wait their turn.
    const [row] = await tx
      .select({ play: plays, game: games })
      .from(plays)
      .innerJoin(games, eq(games.id, plays.gameId))
      .where(and(eq(plays.id, answer.playId), eq(plays.playerId, answer.playerId)))
      .for('update', { of: plays });
    if (!row) return null;
    const { play, game } = row;

    let result: Answered['result'] = null;
    if (play.finishedAt === null && isOpen(game, now)) {
      const { set, asked } = await progress(tx, play, game);
      const current = asked.at(-1);
      const question = set[answer.position];
      if (question && current?.position === answer.position && current.choice === null) {
        const tappedAt = Math.max(current.askedAt.getTime(), answer.tappedAt ?? now.getTime());
        const answeredAt = new Date(Math.min(tappedAt, now.getTime()));
        await tx
          .update(answers)
          .set({ choice: answer.choice, answeredAt })
          .where(and(eq(answers.playId, play.id), eq(answers.position, answer.position)));
        result = {
          correct: answer.choice === question.answer,
          rightOption: question.options[question.answer] ?? '',
        };
      }
    }
    return { result, next: await advance(tx, play, game, now) };
  });
}

/**
 * Finishes plays that were left behind when their game closed, so players get
 * the stars they earned. Safe to run at any time, and as often as needed.
 */
export async function finishClosedPlays(db: Db, now = new Date()): Promise<number> {
  const left = await db
    .select({ id: plays.id })
    .from(plays)
    .innerJoin(games, eq(games.id, plays.gameId))
    .where(and(isNull(plays.finishedAt), lte(games.closesAt, now)));
  // ponytail: one at a time; finish them in batches if a night's leftovers take too long
  for (const { id } of left) {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ play: plays, game: games })
        .from(plays)
        .innerJoin(games, eq(games.id, plays.gameId))
        .where(eq(plays.id, id))
        .for('update', { of: plays });
      if (row) await advance(tx, row.play, row.game, now);
    });
  }
  return left.length;
}

/** Whether the player has started all their free games. They can still finish those. */
// ponytail: applies to everyone, as nobody can subscribe yet; P5.1 lets subscribers through here
export async function trialOver(db: Db, playerId: number): Promise<boolean> {
  return (await db.$count(plays, eq(plays.playerId, playerId))) >= TRIAL_GAMES;
}

async function practiceLimitReached(db: Db, playerId: number, now: Date): Promise<boolean> {
  const today = await db
    .select({ id: plays.id })
    .from(plays)
    .innerJoin(games, eq(games.id, plays.gameId))
    .where(
      and(
        eq(plays.playerId, playerId),
        eq(games.kind, 'practice'),
        gte(plays.startedAt, dhakaDayStart(now)),
      ),
    );
  return today.length >= PRACTICE_PACKS_A_DAY;
}

async function progress(db: Db, play: Play, game: Game) {
  const set = await getSetQuestions(db, game.questionSetId);
  const asked = await db
    .select()
    .from(answers)
    .where(eq(answers.playId, play.id))
    .orderBy(asc(answers.position));
  return { set, asked };
}

/**
 * Repeats the waiting question, asks the next one, or finishes the play. A game
 * that has closed finishes it early, and unanswered questions earn nothing.
 * Call it with the play locked.
 */
async function advance(db: Db, play: Play, game: Game, now: Date): Promise<Step> {
  const { set, asked } = await progress(db, play, game);
  if (play.finishedAt === null && isOpen(game, now)) {
    const last = asked.at(-1);
    // Repeating a question keeps its first time, so asking again can't win back the speed bonus.
    const position = last?.choice === null ? last.position : asked.length;
    const question = set[position];
    if (question) {
      if (position === asked.length) {
        await db
          .insert(answers)
          .values({ playId: play.id, position, questionId: question.id, askedAt: now });
      }
      return {
        kind: 'question',
        playId: play.id,
        position,
        total: set.length,
        text: question.text,
        options: shuffledOptions(play.id, question),
      };
    }
  }

  let correct = 0;
  let stars = 0;
  for (const { position, choice, askedAt, answeredAt } of asked) {
    if (answeredAt === null || choice !== set[position]?.answer) continue;
    correct += 1;
    stars += scoreAnswer(true, answeredAt.getTime() - askedAt.getTime());
  }
  if (play.finishedAt === null) {
    await db.update(plays).set({ finishedAt: now }).where(eq(plays.id, play.id));
    if (stars > 0) {
      // A game that closed before the player finished is paid late, but counts for the night it closed.
      const createdAt =
        game.closesAt && game.closesAt <= now ? new Date(game.closesAt.getTime() - 1) : now;
      const entry = { playerId: play.playerId, reason: 'game', ref: String(play.id) } as const;
      await addStars(db, { ...entry, amount: stars, createdAt });
    }
  }
  return { kind: 'finished', playId: play.id, correct, total: set.length, stars };
}

/** Each play gets its own order, and the same order every time the question is repeated. */
function shuffledOptions(playId: number, question: Question) {
  const rank = (choice: number) =>
    createHash('sha256').update([playId, question.id, choice].join(':')).digest('hex');
  return question.options
    .map((label, choice) => ({ choice, label, rank: rank(choice) }))
    .sort((a, b) => (a.rank < b.rank ? -1 : 1))
    .map(({ choice, label }) => ({ choice, label }));
}
