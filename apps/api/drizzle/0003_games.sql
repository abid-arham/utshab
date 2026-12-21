CREATE TYPE "public"."game_kind" AS ENUM('show', 'practice');--> statement-breakpoint
CREATE TABLE "answers" (
	"play_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"question_id" integer NOT NULL,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	"choice" smallint,
	CONSTRAINT "answers_play_id_position_pk" PRIMARY KEY("play_id","position"),
	CONSTRAINT "answers_play_id_question_id_unique" UNIQUE("play_id","question_id"),
	CONSTRAINT "answers_choice_valid" CHECK ("answers"."choice" between 0 and 3),
	CONSTRAINT "answers_answered_together" CHECK (("answers"."answered_at" is null) = ("answers"."choice" is null)),
	CONSTRAINT "answers_time_valid" CHECK ("answers"."answered_at" >= "answers"."asked_at")
);
--> statement-breakpoint
CREATE TABLE "games" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "games_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"kind" "game_kind" NOT NULL,
	"question_set_id" integer NOT NULL,
	"opens_at" timestamp with time zone NOT NULL,
	"closes_at" timestamp with time zone,
	CONSTRAINT "games_window_valid" CHECK (case when "games"."closes_at" is null then "games"."kind" = 'practice' else "games"."closes_at" > "games"."opens_at" end)
);
--> statement-breakpoint
CREATE TABLE "plays" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "plays_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"game_id" integer NOT NULL,
	"player_id" integer NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "plays_player_id_game_id_unique" UNIQUE("player_id","game_id"),
	CONSTRAINT "plays_time_valid" CHECK ("plays"."finished_at" >= "plays"."started_at")
);
--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_play_id_plays_id_fk" FOREIGN KEY ("play_id") REFERENCES "public"."plays"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_question_set_id_question_sets_id_fk" FOREIGN KEY ("question_set_id") REFERENCES "public"."question_sets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plays" ADD CONSTRAINT "plays_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plays" ADD CONSTRAINT "plays_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "answers_question_id_index" ON "answers" USING btree ("question_id");--> statement-breakpoint
CREATE INDEX "plays_game_id_index" ON "plays" USING btree ("game_id");