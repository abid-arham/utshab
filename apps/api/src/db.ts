import type { NodePgQueryResultHKT } from 'drizzle-orm/node-postgres';
import type { PgDatabase } from 'drizzle-orm/pg-core';
import { Pool } from 'pg';

/** The database, or a transaction on it, so a function can run on its own or as part of a larger one. */
export type Db = PgDatabase<NodePgQueryResultHKT>;

/** Creates a Postgres connection pool. Pooled clients are reused across queries. */
export function createPool(connectionString: string): Pool {
  return new Pool({ connectionString });
}

/** Resolves when Postgres answers a trivial query; rejects when it is unreachable. */
export async function pingPostgres(pool: Pool): Promise<void> {
  await pool.query('select 1');
}
