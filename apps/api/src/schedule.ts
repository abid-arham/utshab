/** Plans quiz nights and practice packs. Run it without arguments to see what is planned. */
import { parseArgs } from 'node:util';
import { and, asc, eq, gt } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { loadConfig } from './config.js';
import { createPool, type Db } from './db.js';
import {
  countUnusedQuestions,
  planPracticePack,
  planShow,
  SHOW_SIZE,
} from './modules/game/planning.js';
import type { Question } from './modules/questions/questions.js';
import { games, questionTopic } from './schema.js';

const USAGE = `Usage:
  pnpm -s schedule                                 what is planned
  pnpm -s schedule show 2027-02-09 [more dates]    one show for each date
  pnpm -s schedule show 2027-02-09 --ramadan       opens at 10:30 PM instead of 9 PM
  pnpm -s schedule practice <topic>                a practice pack, open straight away
Topics: ${questionTopic.enumValues.join(', ')}`;

const dhakaTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  dateStyle: 'full',
  timeStyle: 'short',
});

function print(title: string, questions: Question[]): void {
  console.log(`\n${title}`);
  for (const [i, q] of questions.entries()) {
    console.log(`  ${String(i + 1)}. ${q.text}  → ${q.options[q.answer] ?? ''}  (${q.topic})`);
  }
}

async function run(db: Db, args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args,
    options: { ramadan: { type: 'boolean', default: false } },
    allowPositionals: true,
  });
  const [command, ...rest] = positionals;
  const topic = questionTopic.enumValues.find((name) => name === rest[0]);

  if (command === 'show' && rest.length > 0) {
    // All or none, so that a mistake in one date leaves nothing half done.
    const shows = await db.transaction(async (tx) => {
      const planned: [string, Question[]][] = [];
      for (const day of rest) {
        planned.push([day, await planShow(tx, { day, ramadan: values.ramadan })]);
      }
      return planned;
    });
    for (const [day, questions] of shows) print(`Show on ${day}`, questions);
  } else if (command === 'practice' && topic && rest.length === 1 && !values.ramadan) {
    print(`Practice pack, open now: ${topic}`, await planPracticePack(db, topic));
  } else if (command !== undefined || values.ramadan) {
    throw new Error(USAGE);
  }

  const shows = await db
    .select()
    .from(games)
    .where(and(eq(games.kind, 'show'), gt(games.closesAt, new Date())))
    .orderBy(asc(games.opensAt));
  console.log(`\nShows planned: ${String(shows.length)}`);
  for (const show of shows) console.log(`  ${dhakaTime.format(show.opensAt)}`);
  const left = await countUnusedQuestions(db);
  const more = Math.floor(left / SHOW_SIZE);
  console.log(
    `Unused reviewed questions: ${String(left)} (shows they are enough for: ${String(more)})`,
  );
}

const pool = createPool(loadConfig().databaseUrl);
try {
  await run(drizzle(pool), process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
