CREATE TABLE "probability_cells" (
	"map_id" uuid NOT NULL,
	"q" integer NOT NULL,
	"r" integer NOT NULL,
	"p_initial" double precision NOT NULL,
	"p_current" double precision NOT NULL,
	"weight" double precision DEFAULT 1 NOT NULL,
	CONSTRAINT "probability_cells_map_id_q_r_pk" PRIMARY KEY("map_id","q","r")
);
--> statement-breakpoint
CREATE TABLE "probability_maps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mission_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"status" text NOT NULL,
	"inputs_key" text NOT NULL,
	"origin_lng" double precision NOT NULL,
	"origin_lat" double precision NOT NULL,
	"cell_size_meters" double precision DEFAULT 0 NOT NULL,
	"radius95_meters" double precision DEFAULT 0 NOT NULL,
	"range_radius_meters" double precision DEFAULT 0 NOT NULL,
	"row_probability" double precision DEFAULT 1 NOT NULL,
	"terrain" text DEFAULT 'missing' NOT NULL,
	"containment" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"basis" jsonb,
	"compute_ms" integer DEFAULT 0 NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "probability_maps_mission_version_unique" UNIQUE("mission_id","version")
);
--> statement-breakpoint
ALTER TABLE "probability_cells" ADD CONSTRAINT "probability_cells_map_id_probability_maps_id_fk" FOREIGN KEY ("map_id") REFERENCES "public"."probability_maps"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "probability_maps" ADD CONSTRAINT "probability_maps_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "probability_cells_map_idx" ON "probability_cells" USING btree ("map_id");