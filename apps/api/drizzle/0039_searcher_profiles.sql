CREATE TABLE "searcher_profiles" (
	"searcher_id" uuid PRIMARY KEY NOT NULL,
	"fitness" text,
	"experience" text,
	"skills" text[] DEFAULT '{}' NOT NULL,
	"equipment" text[] DEFAULT '{}' NOT NULL,
	"organization" text,
	"links" text[] DEFAULT '{}' NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "searcher_profiles" ADD CONSTRAINT "searcher_profiles_searcher_id_searchers_id_fk" FOREIGN KEY ("searcher_id") REFERENCES "public"."searchers"("id") ON DELETE cascade ON UPDATE no action;