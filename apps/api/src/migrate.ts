import { ConfigError, loadConfig } from './config.js';
import { createPool } from './db.js';
import { createLogger } from './logger.js';
import { runMigrations } from './migrations.js';
import { readPackageInfo } from './version.js';

const { name, version } = readPackageInfo();

try {
  const config = loadConfig();
  const logger = createLogger(config);
  const pool = createPool(config.databaseUrl);
  try {
    await runMigrations(pool);
    logger.info('migrations up to date');
  } finally {
    await pool.end();
  }
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(`utshab ${name} v${version} cannot migrate.\n${error.message}`);
    console.error('Copy .env.example to .env, or set these variables in the environment.');
    process.exit(1);
  }
  console.error(error);
  process.exit(1);
}
