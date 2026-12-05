CREATE TABLE "polygon_cells" (
	"polygon_id" uuid NOT NULL,
	"q" integer NOT NULL,
	"r" integer NOT NULL,
	"participation_id" uuid NOT NULL,
	"first_at" timestamp with time zone NOT NULL,
	"last_at" timestamp with time zone NOT NULL,
	CONSTRAINT "polygon_cells_polygon_id_q_r_participation_id_pk" PRIMARY KEY("polygon_id","q","r","participation_id")
);
--> statement-breakpoint
ALTER TABLE "polygons" ADD COLUMN "grid_origin" geometry(Point,4326);--> statement-breakpoint
ALTER TABLE "polygon_coverage" ADD COLUMN "cells_counted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "polygon_cells" ADD CONSTRAINT "polygon_cells_polygon_id_polygons_id_fk" FOREIGN KEY ("polygon_id") REFERENCES "public"."polygons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "polygon_cells" ADD CONSTRAINT "polygon_cells_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE cascade ON UPDATE no action;