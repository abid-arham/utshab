/** Imports questions from a sheet: `pnpm -s questions:import questions.tsv`. */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { loadConfig } from './config.js';
import { createPool } from './db.js';
import { importQuestions } from './modules/questions/import.js';

async function run(file: string): Promise<void> {
  // pnpm runs this in apps/api, so find the file from the folder the command was typed in.
  const bytes = await readFile(resolve(process.env.INIT_CWD ?? '.', file));
  // Refuses other encodings, which would turn Bangla into nonsense.
  const tsv = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  const pool = createPool(loadConfig().databaseUrl);
  try {
    const result = await importQuestions(drizzle(pool), tsv);
    console.log(`New questions: ${String(result.added)}`);
    console.log(`Drafts updated: ${String(result.updated)}`);
    console.log(`Already reviewed, so not changed: ${String(result.unchanged)}`);
    if (result.heldBack > 0) {
      console.log(`Kept as drafts until a scholar approves them: ${String(result.heldBack)}`);
    }
    console.log(`Not imported: ${String(result.problems.length)}`);
    for (const problem of result.problems) console.log(`  ${problem}`);
  } finally {
    await pool.end();
  }
}

const file = process.argv[2];
if (file) {
  await run(file).catch((error: unknown) => {
    console.error(
      `Nothing was imported. ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  });
} else {
  console.error('Usage: pnpm -s questions:import <file.tsv>');
  process.exitCode = 1;
}
