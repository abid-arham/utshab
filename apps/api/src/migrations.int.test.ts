import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from './db.js';
import { runMigrations } from './migrations.js';
import { startPostgres, type TestPostgres } from './test/containers.js';

describe('database migrations', () => {
  let postgres: TestPostgres;
  let pool: Pool;

  beforeAll(async () => {
    postgres = await startPostgres();
    pool = createPool(postgres.url);
  });

  afterAll(async () => {
    await pool.end();
    await postgres.stop();
  });

  /** How many migrations drizzle has recorded as applied. */
  async function appliedCount(): Promise<number> {
    const result = await pool.query<{ count: number }>(
      'select count(*)::int as count from drizzle.__drizzle_migrations',
    );
    return result.rows[0]?.count ?? 0;
  }

  async function publicTables(): Promise<string[]> {
    const result = await pool.query<{ name: string }>(
      "select table_name as name from information_schema.tables where table_schema = 'public'",
    );
    return result.rows.map((row) => row.name).sort();
  }

  // These run in order: the first migrates an empty database, the rest build on it.
  it('applies the first migration to an empty database', async () => {
    expect(await publicTables()).toEqual([]);
    await runMigrations(pool);
    expect(await appliedCount()).toBe(1);
  });

  it('adds no tables of its own, because the first migration is empty', async () => {
    expect(await publicTables()).toEqual([]);
  });

  it('is a no-op when run again on an already-migrated database', async () => {
    await runMigrations(pool);
    await runMigrations(pool);
    expect(await appliedCount()).toBe(1);
    expect(await publicTables()).toEqual([]);
  });
});
