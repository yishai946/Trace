-- Settlements and neighbourhoods from OpenStreetMap, which name search areas (#1159). Points in ITM, like the rest of `terrain`.
CREATE TABLE IF NOT EXISTS "terrain"."places" (
	"osm_id" bigint NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"geom" geometry(Point,2039) NOT NULL,
	"on_demand" boolean DEFAULT false NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "places_geom_idx" ON "terrain"."places" USING gist ("geom");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "places_on_demand_osm_idx" ON "terrain"."places" USING btree ("osm_id") WHERE "on_demand";
