ALTER TYPE "public"."timeline_event_type" ADD VALUE 'mission.profile_changed';--> statement-breakpoint
ALTER TABLE "missions" ADD COLUMN "lpb_category" text;--> statement-breakpoint
ALTER TABLE "missions" ADD COLUMN "terrain_type" text;--> statement-breakpoint
ALTER TABLE "missions" ADD COLUMN "experience" text;--> statement-breakpoint
ALTER TABLE "missions" ADD COLUMN "mobility" text;--> statement-breakpoint
ALTER TABLE "missions" ADD COLUMN "destination" text;--> statement-breakpoint
ALTER TABLE "missions" ADD COLUMN "travel_direction" text;