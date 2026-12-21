/** Prints the morning post for our public channel, to copy and paste by hand. */
import { drizzle } from 'drizzle-orm/node-postgres';
import { loadConfig } from './config.js';
import { createPool } from './db.js';
import { channelPost } from './modules/leaderboard/channel-post.js';

const pool = createPool(loadConfig().databaseUrl);
try {
  console.log(
    (await channelPost(drizzle(pool))) ??
      'Nothing to post: no district has stars yet. Stars earned while a show is open count after it closes.',
  );
} finally {
  await pool.end();
}
