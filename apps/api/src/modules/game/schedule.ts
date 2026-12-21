import { and, asc, eq, gt, lte } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { games } from '../../schema.js';

// Bangladesh is UTC+6 all year, with no daylight saving time.
const DHAKA = '+06:00';
const DHAKA_MS = 6 * 60 * 60 * 1_000;

/** Midnight in Dhaka at the start of the day that `now` falls in. */
export function dhakaDayStart(now: Date): Date {
  const day = new Date(now.getTime() + DHAKA_MS).toISOString().slice(0, 10);
  return new Date(`${day}T00:00:00${DHAKA}`);
}

/** Midnight in Dhaka at the start of Saturday, so that the week ends with Friday's show. */
export function dhakaWeekStart(now: Date): Date {
  const day = dhakaDayStart(now).getTime();
  const daysSinceSaturday = (new Date(day + DHAKA_MS).getUTCDay() + 1) % 7;
  return new Date(day - daysSinceSaturday * 24 * 60 * 60 * 1_000);
}

/** The nightly show runs from 9 PM to midnight in Dhaka, or from 10:30 PM in Ramadan, after Taraweeh. */
export function showWindow(day: string, ramadan = false): { opensAt: Date; closesAt: Date } {
  return {
    opensAt: new Date(`${day}T${ramadan ? '22:30' : '21:00'}:00${DHAKA}`),
    closesAt: new Date(`${day}T24:00:00${DHAKA}`),
  };
}

/** Schedules the show for one night, written as `2027-02-09`. The database allows one show a night. */
export async function scheduleShow(
  db: Db,
  show: { day: string; questionSetId: number; ramadan?: boolean },
): Promise<number> {
  const [game] = await db
    .insert(games)
    .values({
      kind: 'show',
      questionSetId: show.questionSetId,
      ...showWindow(show.day, show.ramadan),
    })
    .returning();
  if (!game) throw new Error('Postgres returned no game');
  return game.id;
}

/** When the next show opens, if one is scheduled. */
export async function findNextShowTime(db: Db, now = new Date()): Promise<Date | null> {
  const [game] = await db
    .select({ opensAt: games.opensAt })
    .from(games)
    .where(and(eq(games.kind, 'show'), gt(games.opensAt, now)))
    .orderBy(asc(games.opensAt))
    .limit(1);
  return game?.opensAt ?? null;
}

/** The show that is open now, if there is one. */
export async function findOpenShow(db: Db, now = new Date()) {
  const [game] = await db
    .select()
    .from(games)
    .where(and(eq(games.kind, 'show'), lte(games.opensAt, now), gt(games.closesAt, now)));
  return game ?? null;
}
