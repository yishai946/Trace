CREATE TABLE "scan_routes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"polygon_id" uuid NOT NULL,
	"participation_id" uuid NOT NULL,
	"route" jsonb NOT NULL,
	"walk_seconds" integer NOT NULL,
	"length_meters" integer NOT NULL,
	"mean_grade_percent" real NOT NULL,
	"spacing_meters" real NOT NULL,
	"approved_by" uuid NOT NULL,
	"approved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stale" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "scan_routes" ADD CONSTRAINT "scan_routes_polygon_id_polygons_id_fk" FOREIGN KEY ("polygon_id") REFERENCES "public"."polygons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scan_routes" ADD CONSTRAINT "scan_routes_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scan_routes" ADD CONSTRAINT "scan_routes_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "scan_routes_polygon_participation_idx" ON "scan_routes" USING btree ("polygon_id","participation_id");--> statement-breakpoint
CREATE INDEX "scan_routes_participation_idx" ON "scan_routes" USING btree ("participation_id");