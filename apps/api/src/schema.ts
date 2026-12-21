/**
 * Drizzle schema for the API database. After a change, run `pnpm db:generate`
 * and commit the migration it writes.
 */
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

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
