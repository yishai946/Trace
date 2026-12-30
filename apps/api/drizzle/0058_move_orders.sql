CREATE TYPE "public"."move_status" AS ENUM('pending', 'applied', 'cancelled', 'failed');--> statement-breakpoint
CREATE TABLE "move_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mission_id" uuid NOT NULL,
	"participation_id" uuid NOT NULL,
	"from_polygon_id" uuid NOT NULL,
	"to_polygon_id" uuid,
	"message_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"status" "move_status" DEFAULT 'pending' NOT NULL,
	"failure" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "move_orders" ADD CONSTRAINT "move_orders_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_orders" ADD CONSTRAINT "move_orders_participation_id_participations_id_fk" FOREIGN KEY ("participation_id") REFERENCES "public"."participations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_orders" ADD CONSTRAINT "move_orders_from_polygon_id_polygons_id_fk" FOREIGN KEY ("from_polygon_id") REFERENCES "public"."polygons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_orders" ADD CONSTRAINT "move_orders_to_polygon_id_polygons_id_fk" FOREIGN KEY ("to_polygon_id") REFERENCES "public"."polygons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_orders" ADD CONSTRAINT "move_orders_message_id_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_orders" ADD CONSTRAINT "move_orders_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "move_orders_mission_idx" ON "move_orders" USING btree ("mission_id","status");--> statement-breakpoint
CREATE INDEX "move_orders_message_idx" ON "move_orders" USING btree ("message_id");--> statement-breakpoint
CREATE UNIQUE INDEX "move_orders_pending_idx" ON "move_orders" USING btree ("participation_id") WHERE "move_orders"."status" = 'pending';