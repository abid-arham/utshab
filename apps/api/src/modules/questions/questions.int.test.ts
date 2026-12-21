import { eq } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../db.js';
import { runMigrations } from '../../migrations.js';
import { questions, questionSets } from '../../schema.js';
import { startPostgres, type TestPostgres } from '../../test/containers.js';
import { createQuestionSet, getSetQuestions } from './questions.js';

const valid: typeof questions.$inferInsert = {
  text: '"রূপসী বাংলা" কাব্যগ্রন্থের কবি কে?',
  options: ['কাজী নজরুল ইসলাম', 'জীবনানন্দ দাশ', 'জসীমউদ্দীন', 'সুকান্ত ভট্টাচার্য'],
  answer: 1,
  topic: 'literature',
  difficulty: 2,
  sourceUrl: 'https://example.com/source',
};

describe('questions', () => {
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

  async function addQuestion(change: Partial<typeof valid> = {}): Promise<number> {
    const [row] = await db
      .insert(questions)
      .values({ ...valid, ...change })
      .returning();
    if (!row) throw new Error('no question');
    return row.id;
  }

  it('stores a question as a draft, with its options in order', async () => {
    const id = await addQuestion({ districtId: 'barishal' });
    const [row] = await db.select().from(questions).where(eq(questions.id, id));
    expect(row).toMatchObject({ ...valid, districtId: 'barishal', status: 'draft' });
  });

  it('accepts an option of exactly 20 characters', async () => {
    await expect(addQuestion({ options: ['ক'.repeat(20), 'খ', 'গ', 'ঘ'] })).resolves.toBeTypeOf(
      'number',
    );
  });

  // Casts stand in for input that skips the type checker, such as an imported sheet.
  type Options = typeof valid.options;
  it.each<[string, Partial<typeof valid>, string]>([
    ['blank text', { text: ' ' }, 'questions_text_valid'],
    ['text not in NFC', { text: '\u09dc' }, 'questions_text_valid'],
    [
      'three options',
      { options: ['ক', 'খ', 'গ'] as unknown as Options },
      'questions_options_valid',
    ],
    [
      'a missing option',
      { options: ['ক', 'খ', 'গ', null] as unknown as Options },
      'questions_options_valid',
    ],
    ['a blank option', { options: ['ক', 'খ', 'গ', ''] }, 'questions_options_valid'],
    ['a padded option', { options: ['ক', 'খ', 'গ', 'ক '] }, 'questions_options_valid'],
    ['an option not in NFC', { options: ['ক', 'খ', 'গ', '\u09dc'] }, 'questions_options_valid'],
    [
      'a 21-character option',
      { options: ['ক'.repeat(21), 'খ', 'গ', 'ঘ'] },
      'questions_options_valid',
    ],
    ['a repeated option', { options: ['ক', 'খ', 'গ', 'খ'] }, 'questions_options_valid'],
    ['an answer below the first option', { answer: -1 }, 'questions_answer_valid'],
    ['an answer past the last option', { answer: 4 }, 'questions_answer_valid'],
    ['an unknown difficulty', { difficulty: 4 }, 'questions_difficulty_valid'],
    ['a source that is not a link', { sourceUrl: 'a book' }, 'questions_source_url_valid'],
    ['an unknown district', { districtId: 'atlantis' }, 'questions_district_id_districts_id_fk'],
  ])('rejects %s', async (_case, change, constraint) => {
    await expect(addQuestion(change)).rejects.toMatchObject({ cause: { constraint } });
  });

  describe('question sets', () => {
    const reviewed = () => addQuestion({ status: 'reviewed' });

    it('returns the questions in the order they were picked', async () => {
      const [a, b, c] = [await reviewed(), await reviewed(), await reviewed()];
      const id = await createQuestionSet(db, 'রাত ৯টার কুইজ', [c, a, b]);
      expect((await getSetQuestions(db, id)).map((q) => q.id)).toEqual([c, a, b]);
    });

    it('lets two sets share a question', async () => {
      const shared = await reviewed();
      const first = await createQuestionSet(db, 'এক', [shared]);
      const second = await createQuestionSet(db, 'দুই', [shared]);
      expect(await getSetQuestions(db, first)).toEqual(await getSetQuestions(db, second));
    });

    it('refuses drafts, unknown questions, repeats and empty sets, and saves nothing', async () => {
      const [ok, draft] = [await reviewed(), await addQuestion()];
      const before = await db.$count(questionSets);
      await expect(createQuestionSet(db, 'সেট', [ok, draft, 999_999])).rejects.toThrow(
        `Not reviewed or not found: ${String(draft)}, 999999`,
      );
      await expect(createQuestionSet(db, 'সেট', [ok, ok])).rejects.toThrow();
      await expect(createQuestionSet(db, 'সেট', [])).rejects.toThrow();
      expect(await db.$count(questionSets)).toBe(before);
    });

    it('keeps a question that a set uses from being deleted', async () => {
      const id = await reviewed();
      await createQuestionSet(db, 'সেট', [id]);
      await expect(db.delete(questions).where(eq(questions.id, id))).rejects.toThrow();
    });
  });
});
