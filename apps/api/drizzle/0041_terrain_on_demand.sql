CREATE TABLE "terrain_leases" (
	"mission_id" uuid PRIMARY KEY NOT NULL,
	"west" double precision NOT NULL,
	"south" double precision NOT NULL,
	"east" double precision NOT NULL,
	"north" double precision NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"error" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "terrain_osm_chunks" (
	"key" text PRIMARY KEY NOT NULL,
	"loaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "terrain_tiles" ADD COLUMN "on_demand" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "terrain_leases" ADD CONSTRAINT "terrain_leases_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "terrain"."roads" ADD COLUMN IF NOT EXISTS "on_demand" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "terrain"."trails" ADD COLUMN IF NOT EXISTS "on_demand" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "terrain"."waterways" ADD COLUMN IF NOT EXISTS "on_demand" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "terrain"."water" ADD COLUMN IF NOT EXISTS "on_demand" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "terrain"."coastline" ADD COLUMN IF NOT EXISTS "on_demand" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "terrain"."buildings" ADD COLUMN IF NOT EXISTS "on_demand" boolean DEFAULT false NOT NULL;
