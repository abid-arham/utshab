import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { districts, players } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { getOrCreatePlayer, updatePlayer } from './players.js';

/** Messenger allows 13 quick replies per message, each with a title of up to 20 characters. */
const MAX_BUTTONS = 13;
const MAX_TITLE = 20;

describe('players and districts', () => {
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

  describe('district seed', () => {
    it('has 64 differently named districts', async () => {
      const rows = await db.select().from(districts);
      expect(rows).toHaveLength(64);
      expect(new Set(rows.map((d) => d.name)).size).toBe(64);
    });

    it('fits the division and district pickers into Messenger buttons', async () => {
      const rows = await db.select().from(districts);
      const byDivision = Map.groupBy(rows, (d) => d.division);
      expect(byDivision.size).toBeLessThanOrEqual(MAX_BUTTONS);
      for (const group of byDivision.values())
        expect(group.length).toBeLessThanOrEqual(MAX_BUTTONS);
      for (const title of rows.flatMap((d) => [d.name, d.division])) {
        expect(title.length, title).toBeLessThanOrEqual(MAX_TITLE);
      }
    });

    it('stores Bangla in one normal form, so equal names compare equal', async () => {
      for (const d of await db.select().from(districts)) {
        expect(d.name).toBe(d.name.normalize('NFC'));
        expect(d.division).toBe(d.division.normalize('NFC'));
        expect(d.name + d.division).toMatch(/^[\u0980-\u09ff]+$/);
      }
    });
  });

  describe('getOrCreatePlayer', () => {
    it('creates a player with no profile and no consent', async () => {
      const player = await getOrCreatePlayer(db, 'new-player');
      expect(player).toMatchObject({
        messengerId: 'new-player',
        displayName: null,
        districtId: null,
        privacyAcceptedAt: null,
        publicNameAcceptedAt: null,
      });
      expect(player.createdAt).toBeInstanceOf(Date);
    });

    it('returns the same player, unchanged, the next time', async () => {
      const first = await getOrCreatePlayer(db, 'returning');
      const saved = await updatePlayer(db, first.id, { displayName: 'রহিম' });
      expect(await getOrCreatePlayer(db, 'returning')).toEqual(saved);
    });

    it('creates one player when the same person arrives many times at once', async () => {
      const found = await Promise.all(
        Array.from({ length: 10 }, () => getOrCreatePlayer(db, 'rush')),
      );
      expect(new Set(found.map((p) => p.id)).size).toBe(1);
    });
  });

  describe('updatePlayer', () => {
    it('saves the profile and consent, and leaves other players alone', async () => {
      const other = await getOrCreatePlayer(db, 'bystander');
      const { id } = await getOrCreatePlayer(db, 'updated');
      const now = new Date();
      await updatePlayer(db, id, { districtId: 'bogura', privacyAcceptedAt: now });
      const player = await updatePlayer(db, id, { displayName: 'করিম' });
      expect(player).toMatchObject({
        displayName: 'করিম',
        districtId: 'bogura',
        privacyAcceptedAt: now,
        publicNameAcceptedAt: null,
      });
      expect(await getOrCreatePlayer(db, 'bystander')).toEqual(other);
    });

    it('rejects a district that does not exist', async () => {
      const { id } = await getOrCreatePlayer(db, 'lost');
      await expect(updatePlayer(db, id, { districtId: 'atlantis' })).rejects.toThrow();
      expect((await getOrCreatePlayer(db, 'lost')).districtId).toBeNull();
    });

    it('rejects a blank or oversized display name', async () => {
      const { id } = await getOrCreatePlayer(db, 'nameless');
      await expect(updatePlayer(db, id, { displayName: '  ' })).rejects.toThrow();
      await expect(updatePlayer(db, id, { displayName: 'ক'.repeat(101) })).rejects.toThrow();
    });

    it('reports a player that does not exist', async () => {
      await expect(updatePlayer(db, 999_999, { displayName: 'কেউ না' })).rejects.toThrow(
        'No player 999999',
      );
      expect(await db.$count(players)).toBeGreaterThan(0);
    });
  });
});
