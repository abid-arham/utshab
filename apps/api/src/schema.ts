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
  uniqueIndex,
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
  /** The theme of a practice pack. Shows mix topics, so they have none. */
  topic: questionTopic(),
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

export const gameKind = pgEnum('game_kind', ['show', 'practice']);

/** A question set that players can play during a window of time. */
export const games = pgTable(
  'games',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    kind: gameKind().notNull(),
    questionSetId: integer('question_set_id')
      .notNull()
      .references(() => questionSets.id),
    opensAt: timestamp('opens_at', { withTimezone: true }).notNull(),
    /** Null means it stays open, which only practice packs may do. */
    closesAt: timestamp('closes_at', { withTimezone: true }),
  },
  (t) => [
    // Every show closes at midnight, so this allows one a night, whatever time it opens.
    uniqueIndex('games_one_show_a_night')
      .on(t.closesAt)
      .where(sql`${t.kind} = 'show'`),
    check(
      'games_window_valid',
      sql`case when ${t.closesAt} is null then ${t.kind} = 'practice' else ${t.closesAt} > ${t.opensAt} end`,
    ),
  ],
);

/** One player's go at a game. There is only one, because a second go would know the answers. */
export const plays = pgTable(
  'plays',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    gameId: integer('game_id')
      .notNull()
      .references(() => games.id),
    playerId: integer('player_id')
      .notNull()
      .references(() => players.id),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    unique().on(t.playerId, t.gameId),
    index().on(t.gameId),
    check('plays_time_valid', sql`${t.finishedAt} >= ${t.startedAt}`),
  ],
);

/** A row is added when a question is asked, and completed when it is answered. */
export const answers = pgTable(
  'answers',
  {
    playId: integer('play_id')
      .notNull()
      .references(() => plays.id),
    /** Order in the play, from 0. */
    position: smallint().notNull(),
    questionId: integer('question_id')
      .notNull()
      .references(() => questions.id),
    /** Asked is our time. Answered is Meta's time for the tap, kept between asked and received. */
    askedAt: timestamp('asked_at', { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    /** Index into the question's own options, whatever order the player saw them in. */
    choice: smallint(),
  },
  (t) => [
    primaryKey({ columns: [t.playId, t.position] }),
    unique().on(t.playId, t.questionId),
    index().on(t.questionId),
    check('answers_choice_valid', sql`${t.choice} between 0 and 3`),
    check('answers_answered_together', sql`(${t.answeredAt} is null) = (${t.choice} is null)`),
    check('answers_time_valid', sql`${t.answeredAt} >= ${t.askedAt}`),
  ],
);

export const starReason = pgEnum('star_reason', ['welcome', 'game', 'correction']);

/**
 * Every star a player has gained or lost. The balance is the sum, and is stored
 * nowhere else. A trigger, written by hand in the migration, refuses updates and
 * deletes, so a mistake is fixed by adding a `correction`.
 */
export const starLedger = pgTable(
  'star_ledger',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    playerId: integer('player_id')
      .notNull()
      .references(() => players.id),
    amount: integer().notNull(),
    reason: starReason().notNull(),
    /** What the stars were for, such as the play's ID. The same thing can't be awarded twice. */
    ref: text().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.playerId, t.reason, t.ref),
    index().on(t.createdAt),
    check('star_ledger_amount_valid', sql`${t.amount} <> 0`),
    check('star_ledger_ref_valid', sql`${t.ref} <> ''`),
  ],
);
