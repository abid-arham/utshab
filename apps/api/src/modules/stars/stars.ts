import { eq, sum } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { starLedger } from '../../schema.js';

export type StarEntry = Pick<
  typeof starLedger.$inferSelect,
  'playerId' | 'amount' | 'reason' | 'ref'
>;

/** Adds an entry. Returns false when this reason and ref were already recorded for the player. */
export async function addStars(db: Db, entry: StarEntry): Promise<boolean> {
  const added = await db
    .insert(starLedger)
    .values(entry)
    .onConflictDoNothing({ target: [starLedger.playerId, starLedger.reason, starLedger.ref] })
    .returning({ id: starLedger.id });
  return added.length > 0;
}

export async function getStarBalance(db: Db, playerId: number): Promise<number> {
  const [row] = await db
    .select({ balance: sum(starLedger.amount).mapWith(Number) })
    .from(starLedger)
    .where(eq(starLedger.playerId, playerId));
  return row?.balance ?? 0; // the sum of no entries is null
}
