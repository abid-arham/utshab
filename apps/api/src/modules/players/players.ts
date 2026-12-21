import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { players } from '../../schema.js';

export type Player = typeof players.$inferSelect;

export type PlayerUpdate = Partial<
  Pick<Player, 'displayName' | 'districtId' | 'privacyAcceptedAt' | 'publicNameAcceptedAt'>
>;

/** Finds the player behind a Messenger ID, creating them on their first message. */
export async function getOrCreatePlayer(db: Db, messengerId: string): Promise<Player> {
  // The no-op update makes Postgres return the existing row, so two messages
  // arriving together can't create two players or miss each other's insert.
  const [player] = await db
    .insert(players)
    .values({ messengerId })
    .onConflictDoUpdate({ target: players.messengerId, set: { messengerId } })
    .returning();
  if (!player) throw new Error('Postgres returned no player');
  return player;
}

/** Changes only the fields given. Throws when the player does not exist. */
export async function updatePlayer(db: Db, id: number, update: PlayerUpdate): Promise<Player> {
  const [player] = await db.update(players).set(update).where(eq(players.id, id)).returning();
  if (!player) throw new Error(`No player ${String(id)}`);
  return player;
}

/**
 * Removes everything that says who the player is, for good. Their games and stars
 * stay, because the ledgers and the district league must still add up. If the
 * same person writes again, they are a new player.
 */
export async function anonymisePlayer(db: Db, id: number): Promise<void> {
  await db
    .update(players)
    .set({
      messengerId: `deleted-${randomUUID()}`,
      displayName: null,
      privacyAcceptedAt: null,
      publicNameAcceptedAt: null,
    })
    .where(eq(players.id, id));
}
