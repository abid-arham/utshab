import { eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { players } from '../../schema.js';

export type Player = typeof players.$inferSelect;

export type PlayerUpdate = Partial<
  Pick<Player, 'displayName' | 'districtId' | 'privacyAcceptedAt' | 'publicNameAcceptedAt'>
>;

/** Finds the player behind a Messenger ID, creating them on their first message. */
export async function getOrCreatePlayer(db: NodePgDatabase, messengerId: string): Promise<Player> {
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
export async function updatePlayer(
  db: NodePgDatabase,
  id: number,
  update: PlayerUpdate,
): Promise<Player> {
  const [player] = await db.update(players).set(update).where(eq(players.id, id)).returning();
  if (!player) throw new Error(`No player ${String(id)}`);
  return player;
}
