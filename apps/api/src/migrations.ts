import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Pool } from 'pg';

/**
 * Where the generated SQL lives. Resolved from this module rather than the
 * working directory, so it holds whether the runner is started from the repo
 * root, from `apps/api`, or from the compiled `dist/`.
 */
export const MIGRATIONS_FOLDER = fileURLToPath(new URL('../drizzle', import.meta.url));

/**
 * Applies every migration the database has not seen yet.
 *
 * Drizzle records what it has applied in its own table, so this is safe to run
 * against an empty database and against an already-migrated one: the second
 * run is a no-op.
 */
export async function runMigrations(pool: Pool): Promise<void> {
  await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS_FOLDER });
}
