CREATE TYPE "public"."question_status" AS ENUM('draft', 'reviewed');--> statement-breakpoint
CREATE TYPE "public"."question_topic" AS ENUM('general', 'bangladesh', 'cricket', 'islam', 'job_exam', 'literature', 'science');--> statement-breakpoint
CREATE TABLE "question_set_items" (
	"set_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"question_id" integer NOT NULL,
	CONSTRAINT "question_set_items_set_id_position_pk" PRIMARY KEY("set_id","position"),
	CONSTRAINT "question_set_items_set_id_question_id_unique" UNIQUE("set_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "question_sets" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "question_sets_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "questions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"text" text NOT NULL,
	"options" text[] NOT NULL,
	"answer" smallint NOT NULL,
	"topic" "question_topic" NOT NULL,
	"difficulty" smallint NOT NULL,
	"district_id" text,
	"source_url" text NOT NULL,
	"status" "question_status" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "questions_text_valid" CHECK (btrim("questions"."text") <> '' and "questions"."text" is nfc normalized),
	CONSTRAINT "questions_options_valid" CHECK (cardinality(options) = 4 and array_position(options, null) is null and char_length(options[1]) between 1 and 20 and options[1] = btrim(options[1]) and options[1] is nfc normalized and char_length(options[2]) between 1 and 20 and options[2] = btrim(options[2]) and options[2] is nfc normalized and char_length(options[3]) between 1 and 20 and options[3] = btrim(options[3]) and options[3] is nfc normalized and char_length(options[4]) between 1 and 20 and options[4] = btrim(options[4]) and options[4] is nfc normalized and options[1] not in (options[2], options[3], options[4]) and options[2] not in (options[3], options[4]) and options[3] <> options[4]),
	CONSTRAINT "questions_answer_valid" CHECK ("questions"."answer" between 0 and 3),
	CONSTRAINT "questions_difficulty_valid" CHECK ("questions"."difficulty" between 1 and 3),
	CONSTRAINT "questions_source_url_valid" CHECK ("questions"."source_url" ~ '^https?://[^[:space:]]+$')
);
--> statement-breakpoint
ALTER TABLE "question_set_items" ADD CONSTRAINT "question_set_items_set_id_question_sets_id_fk" FOREIGN KEY ("set_id") REFERENCES "public"."question_sets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_set_items" ADD CONSTRAINT "question_set_items_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "question_set_items_question_id_index" ON "question_set_items" USING btree ("question_id");