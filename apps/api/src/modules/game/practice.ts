import { and, asc, eq, gt, isNotNull, isNull, lte, or } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { games, plays, questionSets, questionTopic } from '../../schema.js';
import { createQuestionSet } from '../questions/questions.js';

export type Topic = (typeof questionTopic.enumValues)[number];

export const PACK_SIZE = 7;

/** Publishes a practice pack. It stays open, and each player can play it once. */
export async function createPracticePack(
  db: Db,
  pack: { name: string; topic: Topic; questionIds: readonly number[]; opensAt?: Date },
): Promise<number> {
  if (pack.questionIds.length !== PACK_SIZE) {
    throw new Error(`A practice pack needs ${String(PACK_SIZE)} questions`);
  }
  return db.transaction(async (tx) => {
    const questionSetId = await createQuestionSet(tx, pack.name, pack.questionIds, pack.topic);
    const [game] = await tx
      .insert(games)
      .values({ kind: 'practice', questionSetId, opensAt: pack.opensAt ?? new Date() })
      .returning();
    if (!game) throw new Error('Postgres returned no game');
    return game.id;
  });
}

/** For each topic, the first open pack that this player hasn't finished. */
export async function findNextPacks(
  db: Db,
  playerId: number,
  now = new Date(),
): Promise<{ topic: Topic; gameId: number }[]> {
  const rows = await db
    .selectDistinctOn([questionSets.topic], { topic: questionSets.topic, gameId: games.id })
    .from(games)
    .innerJoin(questionSets, eq(questionSets.id, games.questionSetId))
    .leftJoin(plays, and(eq(plays.gameId, games.id), eq(plays.playerId, playerId)))
    .where(
      and(
        eq(games.kind, 'practice'),
        isNotNull(questionSets.topic),
        lte(games.opensAt, now),
        or(isNull(games.closesAt), gt(games.closesAt, now)),
        isNull(plays.finishedAt), // also true when the player never started it
      ),
    )
    .orderBy(asc(questionSets.topic), asc(games.id));
  return rows.flatMap(({ topic, gameId }) => (topic ? [{ topic, gameId }] : []));
}
