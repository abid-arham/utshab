import { readFile } from 'node:fs/promises';
import { asc } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { questions } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { importQuestions } from './import.js';

const good = {
  question: 'বগুড়া কোন খাবারের জন্য বিখ্যাত?',
  option1: 'চমচম',
  option2: 'রসমালাই',
  option3: 'দই',
  option4: 'কাচ্চি',
  answer: '3',
  topic: 'bangladesh',
  difficulty: '1',
  source: 'https://example.com/doi',
  district: 'bogura',
  status: '',
};
type Row = typeof good;
/** A sheet with these rows, each a good row with some cells changed. */
const sheet = (...rows: Partial<Row>[]) =>
  [
    Object.keys(good).join('\t'),
    ...rows.map((row) => Object.values({ ...good, ...row }).join('\t')),
  ].join('\r\n');

describe('question import', () => {
  let postgres: TestPostgres;
  let pool: Pool;
  let db: NodePgDatabase;

  beforeAll(async () => {
    postgres = await startPostgres();
    pool = createPool(postgres.url);
    db = drizzle(pool);
    await runMigrations(pool);
  });
  beforeEach(() => db.delete(questions));
  afterAll(async () => {
    await pool.end();
    await postgres.stop();
  });

  const none = { added: 0, updated: 0, unchanged: 0, heldBack: 0, problems: [] };
  const saved = () => db.select().from(questions).orderBy(asc(questions.id));

  it('imports the template that we give to editors', async () => {
    const template = await readFile(
      new URL('../../../../../docs/questions-template.tsv', import.meta.url),
      'utf8',
    );
    expect(await importQuestions(db, template)).toEqual({ ...none, added: 1 });
  });

  it('cleans up spaces, Unicode form, Bangla digits and capital letters', async () => {
    const messy = {
      question: ` ${good.question.normalize('NFD').replace('ড়', '\u09dc')} `,
      option1: ' চমচম ',
      answer: '৩',
      district: 'Bogura',
      status: 'Reviewed',
    };
    expect(await importQuestions(db, `${sheet(messy)}\r\n\t\t\r\n`)).toEqual({ ...none, added: 1 });
    expect(await saved()).toMatchObject([
      {
        text: good.question.normalize('NFC'),
        options: ['চমচম', 'রসমালাই', 'দই', 'কাচ্চি'],
        answer: 2,
        topic: 'bangladesh',
        difficulty: 1,
        districtId: 'bogura',
        sourceUrl: good.source,
        status: 'reviewed',
      },
    ]);
  });

  it('imports the good rows, and lists every problem of the others by row number', async () => {
    const result = await importQuestions(
      db,
      sheet(
        {},
        { question: 'evsjv‡`‡ki ivRavbx †KvbwU?' },
        { question: 'খ?', option2: 'ক'.repeat(21), option4: '', answer: '5' },
        { question: 'গ?', option1: 'দই' },
        { question: 'ঘ?', topic: 'music', difficulty: 'easy', source: 'উইকিপিডিয়া' },
        { question: 'ঙ?', district: 'london', status: 'done' },
        { option1: 'সন্দেশ' },
        { question: 'চ?', option2: 'ক'.repeat(20) },
      ),
    );
    expect(result).toMatchObject({ added: 2, updated: 0, unchanged: 0 });
    expect(result.problems).toEqual([
      'Row 3: question has no Bangla letters: retype it in Unicode (such as Avro), not Bijoy',
      'Row 4: option2 is longer than 20 characters; option4 is empty; answer must be from 1 to 4',
      'Row 5: options must all be different',
      'Row 6: topic must be one of: general, bangladesh, cricket, islam, job_exam, literature, science; difficulty must be from 1 to 3; source must be a link that starts with http',
      'Row 7: status must be draft, reviewed or empty; district "london" is not known',
      'Row 8: question is the same as row 2',
    ]);
    expect((await saved()).map((q) => q.text)).toEqual([good.question.normalize('NFC'), 'চ?']);
  });

  it('updates drafts when the sheet is imported again, but never a reviewed question', async () => {
    await importQuestions(db, sheet({ answer: '1' }));
    const fixed = sheet({ answer: '3', status: 'reviewed' });
    expect(await importQuestions(db, fixed)).toEqual({ ...none, updated: 1 });
    expect(await importQuestions(db, sheet({ answer: '4' }))).toEqual({ ...none, unchanged: 1 });
    expect(await saved()).toMatchObject([{ answer: 2, status: 'reviewed' }]);
  });

  it('keeps questions about Islam as drafts, whatever the sheet says', async () => {
    const result = await importQuestions(db, sheet({ topic: 'islam', status: 'reviewed' }));
    expect(result).toEqual({ ...none, added: 1, heldBack: 1 });
    expect(await saved()).toMatchObject([{ status: 'draft' }]);
  });

  it('adds a question once when two imports run at the same time', async () => {
    await Promise.all([importQuestions(db, sheet({})), importQuestions(db, sheet({}))]);
    expect(await saved()).toHaveLength(1);
  });

  it('explains a file that is not tab-separated', async () => {
    await expect(importQuestions(db, sheet({}).replaceAll('\t', ','))).rejects.toThrow(
      'Tab-separated values (.tsv)',
    );
  });
});
