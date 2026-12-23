CREATE EXTENSION IF NOT EXISTS postgis_raster;--> statement-breakpoint
CREATE TABLE "terrain_tiles" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "terrain_tiles_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"layer" text NOT NULL,
	"tile_key" text NOT NULL,
	"rast" "raster" NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "terrain_tiles_layer_key_idx" ON "terrain_tiles" USING btree ("layer","tile_key");--> statement-breakpoint
CREATE INDEX "terrain_tiles_extent_idx" ON "terrain_tiles" USING gist (ST_ConvexHull("rast"));