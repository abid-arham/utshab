CREATE TYPE "public"."star_reason" AS ENUM('welcome', 'game', 'correction');--> statement-breakpoint
CREATE TABLE "star_ledger" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "star_ledger_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"player_id" integer NOT NULL,
	"amount" integer NOT NULL,
	"reason" "star_reason" NOT NULL,
	"ref" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "star_ledger_player_id_reason_ref_unique" UNIQUE("player_id","reason","ref"),
	CONSTRAINT "star_ledger_amount_valid" CHECK ("star_ledger"."amount" <> 0),
	CONSTRAINT "star_ledger_ref_valid" CHECK ("star_ledger"."ref" <> '')
);
--> statement-breakpoint
ALTER TABLE "star_ledger" ADD CONSTRAINT "star_ledger_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Written by hand: drizzle does not generate triggers.
-- For ledgers that may only be added to. Statement-level, so it also covers TRUNCATE.
CREATE FUNCTION "refuse_ledger_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "star_ledger_append_only" BEFORE UPDATE OR DELETE OR TRUNCATE ON "star_ledger"
FOR EACH STATEMENT EXECUTE FUNCTION "refuse_ledger_change"();
