CREATE TABLE "polygon_coverage" (
	"polygon_id" uuid PRIMARY KEY NOT NULL,
	"area" jsonb,
	"cursors" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"searched" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "polygon_coverage" ADD CONSTRAINT "polygon_coverage_polygon_id_polygons_id_fk" FOREIGN KEY ("polygon_id") REFERENCES "public"."polygons"("id") ON DELETE cascade ON UPDATE no action;