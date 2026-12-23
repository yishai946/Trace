-- Terrain from OpenStreetMap (ODbL, © OpenStreetMap contributors), filled by `pnpm terrain:import`. Geometry is in ITM (EPSG:2039), so distances are in metres.
CREATE SCHEMA IF NOT EXISTS "terrain";--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "terrain"."roads" (
	"osm_id" bigint NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"geom" geometry(LineString,2039) NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "roads_geom_idx" ON "terrain"."roads" USING gist ("geom");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "terrain"."trails" (
	"osm_id" bigint NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"geom" geometry(LineString,2039) NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "trails_geom_idx" ON "terrain"."trails" USING gist ("geom");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "terrain"."waterways" (
	"osm_id" bigint NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"geom" geometry(LineString,2039) NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "waterways_geom_idx" ON "terrain"."waterways" USING gist ("geom");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "terrain"."water" (
	"osm_id" bigint NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"geom" geometry(MultiPolygon,2039) NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "water_geom_idx" ON "terrain"."water" USING gist ("geom");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "terrain"."coastline" (
	"osm_id" bigint NOT NULL,
	"name" text,
	"geom" geometry(LineString,2039) NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "coastline_geom_idx" ON "terrain"."coastline" USING gist ("geom");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "terrain"."buildings" (
	"osm_id" bigint NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"geom" geometry(MultiPolygon,2039) NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "buildings_geom_idx" ON "terrain"."buildings" USING gist ("geom");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "terrain"."import_info" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"source" text NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_info_single_row" CHECK ("id" = 1)
);
