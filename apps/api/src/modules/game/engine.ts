import { createHash } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { answers, games, plays } from '../../schema.js';
import { getSetQuestions, type Question } from '../questions/questions.js';
import { addStars } from '../stars/stars.js';
import { scoreAnswer } from './scoring.js';

type Game = typeof games.$inferSelect;
type Play = typeof plays.$inferSelect;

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
  | { kind: 'closed' };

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
    await tx.insert(plays).values({ gameId, playerId, startedAt: now }).onConflictDoNothing();
    const [play] = await tx
      .select()
      .from(plays)
      .where(and(eq(plays.gameId, gameId), eq(plays.playerId, playerId)))
      .for('update');
    if (!play) throw new Error('Postgres returned no play');
    return advance(tx, play, game, now);
  });
}

/** Records an answer and returns the next step. An answer to any but the current question is ignored. */
export async function answerQuestion(
  db: Db,
  answer: { playId: number; playerId: number; position: number; choice: number },
  now = new Date(),
): Promise<Answered> {
  return db.transaction(async (tx) => {
    // Locking the play makes simultaneous taps wait their turn.
    const [row] = await tx
      .select({ play: plays, game: games })
      .from(plays)
      .innerJoin(games, eq(games.id, plays.gameId))
      .where(and(eq(plays.id, answer.playId), eq(plays.playerId, answer.playerId)))
      .for('update', { of: plays });
    if (!row) throw new Error(`Player ${String(answer.playerId)} has no such play`);
    const { play, game } = row;

    let result: Answered['result'] = null;
    if (play.finishedAt === null && isOpen(game, now)) {
      const { set, asked } = await progress(tx, play, game);
      const current = asked.at(-1);
      const question = set[answer.position];
      if (question && current?.position === answer.position && current.choice === null) {
        await tx
          .update(answers)
          .set({ choice: answer.choice, answeredAt: now })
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
      const { playerId } = play;
      await addStars(db, { playerId, amount: stars, reason: 'game', ref: String(play.id) });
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
