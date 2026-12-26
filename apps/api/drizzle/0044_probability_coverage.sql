ALTER TABLE "probability_maps" ADD COLUMN "row_current" double precision DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "probability_maps" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "probability_maps" SET "row_current" = "row_probability";
