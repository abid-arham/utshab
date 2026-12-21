/**
 * Drizzle schema for the API database. After a change, run `pnpm db:generate`
 * and commit the migration it writes.
 */
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';

/** The 64 districts, seeded by the migration that creates the table. Names are in Bangla. */
export const districts = pgTable('districts', {
  /** The official English name in lower case, e.g. `coxs-bazar`. Safe to use in button payloads. */
  id: text().primaryKey(),
  name: text().notNull().unique(),
  division: text().notNull(),
});

export const players = pgTable(
  'players',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    /** Page-scoped: the same person has a different ID on another Facebook Page. */
    messengerId: text('messenger_id').notNull().unique(),
    displayName: text('display_name'),
    districtId: text('district_id').references(() => districts.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    /** Consent is stored as the time it was given; null means not given. */
    privacyAcceptedAt: timestamp('privacy_accepted_at', { withTimezone: true }),
    /** Agreed to have their name shown on public leaderboards. */
    publicNameAcceptedAt: timestamp('public_name_accepted_at', { withTimezone: true }),
  },
  (t) => [
    index().on(t.districtId),
    check(
      'players_display_name_length',
      sql`char_length(btrim(${t.displayName})) > 0 and char_length(${t.displayName}) <= 100`,
    ),
  ],
);

export const questionTopic = pgEnum('question_topic', [
  'general',
  'bangladesh',
  'cricket',
  'islam',
  'job_exam',
  'literature',
  'science',
]);

/** Whether a question is scheduled is not a status: it follows from the sets it is in. */
export const questionStatus = pgEnum('question_status', ['draft', 'reviewed']);

/** Options are shown on Messenger buttons, which hold 20 characters. */
const optionRules = [
  'cardinality(options) = 4',
  'array_position(options, null) is null',
  ...[1, 2, 3, 4].map(
    (i) =>
      `char_length(options[${String(i)}]) between 1 and 20 and options[${String(i)}] = btrim(options[${String(i)}]) and options[${String(i)}] is nfc normalized`,
  ),
  'options[1] not in (options[2], options[3], options[4])',
  'options[2] not in (options[3], options[4])',
  'options[3] <> options[4]',
].join(' and ');

export const questions = pgTable(
  'questions',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    text: text().notNull(),
    options: text().array().$type<[string, string, string, string]>().notNull(),
    /** Index of the right option, from 0 to 3. */
    answer: smallint().notNull(),
    topic: questionTopic().notNull(),
    /** 1 is easy, 2 is medium, 3 is hard. */
    difficulty: smallint().notNull(),
    /** Set when the question is about one district. */
    districtId: text('district_id').references(() => districts.id),
    /** Where the answer was checked. */
    sourceUrl: text('source_url').notNull(),
    status: questionStatus().notNull().default('draft'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('questions_text_valid', sql`btrim(${t.text}) <> '' and ${t.text} is nfc normalized`),
    check('questions_options_valid', sql.raw(optionRules)),
    check('questions_answer_valid', sql`${t.answer} between 0 and 3`),
    check('questions_difficulty_valid', sql`${t.difficulty} between 1 and 3`),
    check('questions_source_url_valid', sql`${t.sourceUrl} ~ '^https?://[^[:space:]]+$'`),
  ],
);

/** An ordered list of questions, such as one night's show or one practice pack. */
export const questionSets = pgTable('question_sets', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const questionSetItems = pgTable(
  'question_set_items',
  {
    setId: integer('set_id')
      .notNull()
      .references(() => questionSets.id),
    /** Order in the set, from 0. */
    position: smallint().notNull(),
    questionId: integer('question_id')
      .notNull()
      .references(() => questions.id),
  },
  (t) => [
    primaryKey({ columns: [t.setId, t.position] }),
    unique().on(t.setId, t.questionId),
    index().on(t.questionId),
  ],
);
