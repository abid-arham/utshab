import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { respond } from '../messenger/conversation.js';
import { getOrCreatePlayer, updatePlayer } from '../players/players.js';
import { addStars, type StarEntry } from '../stars/stars.js';
import { getDistrictLeague } from './district-league.js';

const from = new Date('2027-01-09T00:00:00+06:00');
const to = new Date('2027-01-16T00:00:00+06:00');
const during = new Date('2027-01-10T12:00:00+06:00');

describe('district league', () => {
  let postgres: TestPostgres;
  let pool: Pool;
  let db: NodePgDatabase;
  let entries = 0;

  beforeAll(async () => {
    postgres = await startPostgres();
    pool = createPool(postgres.url);
    db = drizzle(pool);
    await runMigrations(pool);
  });

  afterAll(async () => {
    await pool.end();
    await postgres.stop();
  });

  async function earn(
    who: string,
    districtId: string | null,
    amount: number,
    createdAt = during,
    reason: StarEntry['reason'] = 'game',
  ) {
    const { id } = await getOrCreatePlayer(db, who);
    await updatePlayer(db, id, { districtId });
    await addStars(db, { playerId: id, amount, reason, ref: String(entries++), createdAt });
  }
  const tap = (senderId: string, now = during) =>
    respond(db, { id: 'e', senderId, sentAt: 0, payload: 'league' }, now);

  // These run in order, on the same ledger.
  it('says so when no district has any stars', async () => {
    expect(await getDistrictLeague(db, from, to)).toEqual([]);
    await earn('newcomer', 'sylhet', 300, during, 'welcome');
    const { text } = await tap('newcomer');
    expect(text).toContain('এখনো কোনো জেলা ⭐ পায়নি।');
    expect(text).toContain('আপনার জেলা এখনো তালিকায় নেই।');
  });

  it("adds up each district's ten best players of the week", async () => {
    // Twelve players at 100 beat nobody by numbers alone: only ten of them count.
    for (let i = 0; i < 12; i++) await earn(`dhaka${String(i)}`, 'dhaka', 100);
    await earn('bogura1', 'bogura', 700);
    await earn('bogura1', 'bogura', 400); // two games by one player
    await earn('khulna1', 'khulna', 1000); // level with Dhaka
    await earn('rajshahi1', 'rajshahi', 50);
    await earn('rajshahi1', 'rajshahi', -20, during, 'correction');

    // None of these count.
    await earn('bogura1', 'bogura', 9999, new Date(from.getTime() - 1));
    await earn('bogura1', 'bogura', 9999, to);
    await earn('cheat', 'feni', 100);
    await earn('cheat', 'feni', -100, during, 'correction');
    await earn('nowhere', null, 9999);

    const league = await getDistrictLeague(db, from, to);
    expect(league.map((d) => [d.rank, d.districtId, d.stars])).toEqual([
      [1, 'bogura', 1100],
      [2, 'khulna', 1000],
      [2, 'dhaka', 1000],
      [4, 'rajshahi', 30],
    ]);
  });

  it('shows the league and the place of the player’s district in chat', async () => {
    const { text } = await tap('dhaka0', new Date(during.getTime() + 1));
    expect(text).toContain('১. বগুড়া: ১,১০০ ⭐\n২. খুলনা: ১,০০০ ⭐\n২. ঢাকা: ১,০০০ ⭐');
    expect(text).toContain('আপনার জেলা ঢাকা আছে ২ নম্বরে।');
    expect(text).not.toContain('রাত ১২টার পর');
  });
});
