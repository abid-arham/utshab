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
 * The districts that earned stars from `from` until just before `to`, best
 * first. The welcome bonus doesn't count, or signing up would win the league.
 */
// ponytail: computed on every read; cache the result if the query gets slow
export async function getDistrictLeague(db: Db, from: Date, to: Date): Promise<DistrictStanding[]> {
  const { rows } = await db.execute<DistrictStanding>(sql`
    with totals as (
      select ${players.districtId} as district_id, sum(${starLedger.amount}) as stars
      from ${starLedger}
      join ${players} on ${players.id} = ${starLedger.playerId}
      where ${starLedger.reason} <> 'welcome'
        and ${starLedger.createdAt} >= ${from.toISOString()}
        and ${starLedger.createdAt} < ${to.toISOString()}
      group by ${players.id}
      having sum(${starLedger.amount}) > 0
    ),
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
