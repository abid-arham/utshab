import { eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../../db.js';
import { districts, questions, questionStatus, questionTopic } from '../../schema.js';

const REQUIRED = [
  'question',
  'option1',
  'option2',
  'option3',
  'option4',
  'answer',
  'topic',
  'difficulty',
  'source',
];

export interface ImportResult {
  added: number;
  /** Drafts from an earlier import, replaced by what the sheet says now. */
  updated: number;
  /** Already reviewed, so the sheet no longer changes them. */
  unchanged: number;
  /** Marked as reviewed in the sheet, but saved as drafts because they are about Islam. */
  heldBack: number;
  /** One line for each row that was not imported, by its row number in the sheet. */
  problems: string[];
}

const option = z.string().min(1, 'is empty').max(20, 'is longer than 20 characters');
/** Accepts Bangla digits too. */
const digit = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)))
    .pipe(z.string().regex(new RegExp(`^[1-${String(max)}]$`), `must be from 1 to ${String(max)}`))
    .transform(Number);

const rowSchema = z.object({
  question: z
    .string()
    .min(1, 'is empty')
    .max(500, 'is longer than 500 characters')
    // Bijoy and other old fonts store Bangla as Latin letters, which phones show as nonsense.
    .regex(
      /[\u0980-\u09ff]/,
      'has no Bangla letters: retype it in Unicode (such as Avro), not Bijoy',
    ),
  options: z
    .tuple([option, option, option, option])
    .refine((all) => new Set(all).size === 4, 'must all be different'),
  answer: digit(4),
  topic: z.enum(questionTopic.enumValues, `must be one of: ${questionTopic.enumValues.join(', ')}`),
  difficulty: digit(3),
  source: z.string().regex(/^https?:\/\/\S+$/, 'must be a link that starts with http'),
  status: z.enum(questionStatus.enumValues, 'must be draft, reviewed or empty'),
});

/**
 * Imports a sheet saved as tab-separated values, with column names in its first
 * row. Good rows are saved even when others have problems. Importing the same
 * sheet again is safe: a question is recognised by its text.
 */
export async function importQuestions(db: Db, tsv: string): Promise<ImportResult> {
  const [header = [], ...lines] = tsv
    .split(/\r?\n/)
    .map((line) => line.split('\t').map((cell) => cell.normalize('NFC').trim()));
  const columns = header.map((name) => name.toLowerCase());
  const missing = REQUIRED.filter((name) => !columns.includes(name));
  if (missing.length > 0) {
    throw new Error(
      `Columns not found: ${missing.join(', ')}. In Google Sheets, use File > Download > Tab-separated values (.tsv).`,
    );
  }

  return db.transaction(async (tx) => {
    // Two imports at the same time must not both add the same question.
    await tx.execute(sql`lock table ${questions} in share row exclusive mode`);
    const known = new Set((await tx.select().from(districts)).map((d) => d.id));

    const result: ImportResult = { added: 0, updated: 0, unchanged: 0, heldBack: 0, problems: [] };
    const rows = new Map<
      string,
      { line: number; heldBack: boolean; value: typeof questions.$inferInsert }
    >();
    for (const [i, cells] of lines.entries()) {
      if (cells.every((cell) => cell === '')) continue;
      const line = i + 2; // the sheet counts from 1, and row 1 is the header
      const cell = (name: string) => cells[columns.indexOf(name)] ?? '';
      const parsed = rowSchema.safeParse({
        ...Object.fromEntries(REQUIRED.map((name) => [name, cell(name)])),
        options: [1, 2, 3, 4].map((n) => cell(`option${String(n)}`)),
        status: cell('status').toLowerCase() || 'draft',
      });
      const problems = (parsed.error?.issues ?? []).map(({ path: [field, index], message }) =>
        typeof index === 'number'
          ? `option${String(index + 1)} ${message}`
          : `${String(field)} ${message}`,
      );
      const district = cell('district').toLowerCase();
      if (district && !known.has(district)) problems.push(`district "${district}" is not known`);
      const first = rows.get(cell('question'));
      if (first) problems.push(`question is the same as row ${String(first.line)}`);
      if (!parsed.success || problems.length > 0) {
        result.problems.push(`Row ${String(line)}: ${problems.join('; ')}`);
        continue;
      }
      const { question, options, answer, topic, difficulty, source, status } = parsed.data;
      // A scholar has to approve these first (P8.3).
      const heldBack = topic === 'islam' && status === 'reviewed';
      rows.set(question, {
        line,
        heldBack,
        value: {
          text: question,
          options,
          answer: answer - 1,
          topic,
          difficulty,
          districtId: district || null,
          sourceUrl: source,
          status: heldBack ? 'draft' : status,
        },
      });
    }
    if (rows.size === 0) return result;

    const saved = await tx
      .select({ id: questions.id, text: questions.text, status: questions.status })
      .from(questions)
      .where(inArray(questions.text, [...rows.keys()]));
    const existing = new Map(saved.map((q) => [q.text, q]));
    for (const { value, heldBack } of rows.values()) {
      const old = existing.get(value.text);
      if (heldBack && old?.status !== 'reviewed') result.heldBack += 1;
      if (!old) {
        await tx.insert(questions).values(value);
        result.added += 1;
      } else if (old.status === 'draft') {
        await tx.update(questions).set(value).where(eq(questions.id, old.id));
        result.updated += 1;
      } else {
        result.unchanged += 1;
      }
    }
    return result;
  });
}
