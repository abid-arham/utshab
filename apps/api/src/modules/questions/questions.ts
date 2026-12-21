import { and, asc, eq, getTableColumns, inArray } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { questions, questionSetItems, questionSets } from '../../schema.js';

export type Question = typeof questions.$inferSelect;

/** Saves an ordered set of questions and returns its ID. Players see only reviewed questions. */
export async function createQuestionSet(
  db: NodePgDatabase,
  name: string,
  questionIds: readonly number[],
): Promise<number> {
  return db.transaction(async (tx) => {
    const reviewed = await tx
      .select({ id: questions.id })
      .from(questions)
      .where(and(inArray(questions.id, [...questionIds]), eq(questions.status, 'reviewed')));
    const usable = new Set(reviewed.map((q) => q.id));
    const refused = questionIds.filter((id) => !usable.has(id));
    if (refused.length > 0) throw new Error(`Not reviewed or not found: ${refused.join(', ')}`);

    const [set] = await tx.insert(questionSets).values({ name }).returning();
    if (!set) throw new Error('Postgres returned no question set');
    await tx
      .insert(questionSetItems)
      .values(questionIds.map((questionId, position) => ({ setId: set.id, position, questionId })));
    return set.id;
  });
}

/** The set's questions, in the order they are asked. */
export async function getSetQuestions(db: NodePgDatabase, setId: number): Promise<Question[]> {
  return db
    .select(getTableColumns(questions))
    .from(questionSetItems)
    .innerJoin(questions, eq(questions.id, questionSetItems.questionId))
    .where(eq(questionSetItems.setId, setId))
    .orderBy(asc(questionSetItems.position));
}
