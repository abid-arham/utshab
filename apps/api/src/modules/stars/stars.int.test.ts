import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { starLedger } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { getOrCreatePlayer } from '../players/players.js';
import { addStars, getStarBalance, giveWelcomeBonus } from './stars.js';

describe('star ledger', () => {
  let postgres: TestPostgres;
  let pool: Pool;
  let db: NodePgDatabase;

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

  const newPlayer = async (name: string) => (await getOrCreatePlayer(db, name)).id;

  it('starts every player at zero', async () => {
    expect(await getStarBalance(db, await newPlayer('new'))).toBe(0);
  });

  it('adds up entries, including negative corrections, for that player only', async () => {
    const [playerId, other] = [await newPlayer('earner'), await newPlayer('other')];
    await addStars(db, { playerId, amount: 300, reason: 'welcome', ref: 'join' });
    await addStars(db, { playerId, amount: 95, reason: 'game', ref: '1' });
    await addStars(db, { playerId, amount: -10, reason: 'correction', ref: 'question-7' });
    await addStars(db, { playerId: other, amount: 40, reason: 'game', ref: '1' });
    expect(await getStarBalance(db, playerId)).toBe(385);
    expect(await getStarBalance(db, other)).toBe(40);
  });

  it('awards the same thing once, even when asked many times at once', async () => {
    const playerId = await newPlayer('retry');
    const award = { playerId, amount: 50, reason: 'game', ref: '9' } as const;
    const added = await Promise.all(Array.from({ length: 10 }, () => addStars(db, award)));
    expect(added.filter(Boolean)).toHaveLength(1);
    expect(await getStarBalance(db, playerId)).toBe(50);
  });

  it('gives the welcome bonus once, however often the player joins', async () => {
    const join = async () => giveWelcomeBonus(db, await newPlayer('joiner'));
    expect((await Promise.all([join(), join(), join()])).filter(Boolean)).toHaveLength(1);
    expect(await join()).toBe(false);
    expect(await getStarBalance(db, await newPlayer('joiner'))).toBe(300);
  });

  it('rejects an entry of zero stars, a blank reference and an unknown player', async () => {
    const playerId = await newPlayer('strict');
    const entry = { playerId, amount: 5, reason: 'game', ref: '1' } as const;
    await expect(addStars(db, { ...entry, amount: 0 })).rejects.toThrow();
    await expect(addStars(db, { ...entry, ref: '' })).rejects.toThrow();
    await expect(addStars(db, { ...entry, playerId: 999_999 })).rejects.toThrow();
    expect(await getStarBalance(db, playerId)).toBe(0);
  });

  it.each(['update star_ledger set amount = 1', 'delete from star_ledger', 'truncate star_ledger'])(
    'refuses "%s"',
    async (statement) => {
      const playerId = await newPlayer(statement);
      await addStars(db, { playerId, amount: 20, reason: 'game', ref: '1' });
      const before = await db.select().from(starLedger);
      await expect(pool.query(statement)).rejects.toThrow('star_ledger is append-only');
      expect(await db.select().from(starLedger)).toEqual(before);
    },
  );
});
