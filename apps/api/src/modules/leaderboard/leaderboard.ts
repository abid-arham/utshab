import { sql } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { districts, players, starLedger } from '../../schema.js';

/** Only a district's best players count, so that large districts don't win on size alone. */
const TOP_PLAYERS = 10;

export interface DistrictStanding extends Record<string, unknown> {
  districtId: string;
  name: string;
  /** What the district's best players earned together. */
  stars: number;
  /** Districts with the same stars share a rank. */
  rank: number;
}

/**
 * What each player earned from `from` until just before `to`. The welcome bonus
 * doesn't count, or signing up would win the league.
 */
// ponytail: computed on every read; cache the results if the queries get slow
const totals = (from: Date, to: Date) => sql`
  select ${players.id} as player_id, ${players.districtId} as district_id,
    sum(${starLedger.amount}) as stars
  from ${starLedger}
  join ${players} on ${players.id} = ${starLedger.playerId}
  where ${starLedger.reason} <> 'welcome'
    and ${starLedger.createdAt} >= ${from.toISOString()}
    and ${starLedger.createdAt} < ${to.toISOString()}
  group by ${players.id}
  having sum(${starLedger.amount}) > 0`;

/** The districts that earned stars from `from` until just before `to`, best first. */
export async function getDistrictLeague(db: Db, from: Date, to: Date): Promise<DistrictStanding[]> {
  const { rows } = await db.execute<DistrictStanding>(sql`
    with totals as (${totals(from, to)}),
    placed as (
      select *, row_number() over (partition by district_id order by stars desc) as place from totals
    )
    select ${districts.id} as "districtId", ${districts.name} as name,
      sum(placed.stars)::int as stars,
      rank() over (order by sum(placed.stars) desc)::int as rank
    from placed
    join ${districts} on ${districts.id} = placed.district_id
    where place <= ${TOP_PLAYERS}
    group by ${districts.id}
    order by rank, name
  `);
  return rows;
}

export interface PlayerRank extends Record<string, unknown> {
  national: number;
  /** Among the players of the same district. */
  district: number;
}

/** The player's place for the same period, or null if they earned nothing in it. Ties share a place. */
export async function getPlayerRank(
  db: Db,
  playerId: number,
  from: Date,
  to: Date,
): Promise<PlayerRank | null> {
  const { rows } = await db.execute<PlayerRank>(sql`
    select national, district from (
      select player_id,
        rank() over (order by stars desc)::int as national,
        rank() over (partition by district_id order by stars desc)::int as district
      from (${totals(from, to)}) as totals
    ) as ranks
    where player_id = ${playerId}
  `);
  return rows[0] ?? null;
}
