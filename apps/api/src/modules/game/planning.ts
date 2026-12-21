import { and, asc, eq, notExists, sql } from 'drizzle-orm';
import type { Db } from '../../db.js';
import { games, questions, questionSetItems } from '../../schema.js';
import { createQuestionSet, type Question } from '../questions/questions.js';
import { createPracticePack, PACK_SIZE, type Topic } from './practice.js';
import { scheduleShow, showWindow } from './schedule.js';

export const SHOW_SIZE = 10;

/** Reviewed questions that no show or practice pack has used. */
const unused = (db: Db) =>
  and(
    eq(questions.status, 'reviewed'),
    notExists(
      db.select().from(questionSetItems).where(eq(questionSetItems.questionId, questions.id)),
    ),
  );

export async function countUnusedQuestions(db: Db): Promise<number> {
  return db.$count(questions, unused(db));
}

/** Takes unused questions, the oldest first and the topics in turn. Returns them easiest first. */
async function pick(db: Db, count: number, topic?: Topic): Promise<Question[]> {
  // Two people planning at the same time must not get the same questions.
  await db.execute(sql`lock table ${questionSetItems} in share row exclusive mode`);
  const picked = await db
    .select()
    .from(questions)
    .where(and(unused(db), topic && eq(questions.topic, topic)))
    .orderBy(
      sql`row_number() over (partition by ${questions.topic} order by ${questions.id})`,
      asc(questions.id),
    )
    .limit(count);
  if (picked.length < count) {
    const about = topic ? ` about ${topic}` : '';
    throw new Error(
      `This needs ${String(count)} reviewed questions${about} that have not been used, and there are ${String(picked.length)}`,
    );
  }
  return picked.sort((a, b) => a.difficulty - b.difficulty || a.id - b.id);
}

const ids = (picked: Question[]) => picked.map((q) => q.id);

/** Schedules the show for one night, written as `2027-02-09`, and returns its questions. */
export async function planShow(
  db: Db,
  { day, ramadan = false }: { day: string; ramadan?: boolean },
  now = new Date(),
): Promise<Question[]> {
  // The second check catches days that don't exist, such as 30 February.
  const isDay = /^\d{4}-\d{2}-\d{2}$/.test(day) && isRealDay(day);
  if (!isDay) throw new Error(`"${day}" is not a date like 2027-02-09`);
  const { closesAt } = showWindow(day, ramadan);
  if (closesAt <= now) throw new Error(`${day} is in the past`);

  return db.transaction(async (tx) => {
    const picked = await pick(tx, SHOW_SIZE);
    const show = and(eq(games.kind, 'show'), eq(games.closesAt, closesAt));
    if ((await tx.$count(games, show)) > 0) throw new Error(`${day} already has a show`);
    const questionSetId = await createQuestionSet(tx, `Show ${day}`, ids(picked));
    await scheduleShow(tx, { day, questionSetId, ramadan });
    return picked;
  });
}

function isRealDay(day: string): boolean {
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
}

/** Publishes a practice pack on one topic straight away, and returns its questions. */
export async function planPracticePack(
  db: Db,
  topic: Topic,
  now = new Date(),
): Promise<Question[]> {
  return db.transaction(async (tx) => {
    const picked = await pick(tx, PACK_SIZE, topic);
    await createPracticePack(tx, {
      name: `Practice: ${topic}`,
      topic,
      questionIds: ids(picked),
      opensAt: now,
    });
    return picked;
  });
}
