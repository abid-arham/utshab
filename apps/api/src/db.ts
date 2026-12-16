import { Pool } from 'pg';

/** Creates a Postgres connection pool. Pooled clients are reused across queries. */
export function createPool(connectionString: string): Pool {
  return new Pool({ connectionString });
}

/** Resolves when Postgres answers a trivial query; rejects when it is unreachable. */
export async function pingPostgres(pool: Pool): Promise<void> {
  await pool.query('select 1');
}
