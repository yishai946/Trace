CREATE TYPE "public"."seen_kind" AS ENUM('seen', 'sos_ack');--> statement-breakpoint
CREATE TABLE "commander_seen" (
	"user_id" uuid NOT NULL,
	"mission_id" uuid NOT NULL,
	"kind" "seen_kind" NOT NULL,
	"item_id" uuid NOT NULL,
	"marked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "commander_seen_user_id_mission_id_kind_item_id_pk" PRIMARY KEY("user_id","mission_id","kind","item_id")
);
--> statement-breakpoint
ALTER TABLE "commander_seen" ADD CONSTRAINT "commander_seen_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commander_seen" ADD CONSTRAINT "commander_seen_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "commander_seen_mission_idx" ON "commander_seen" USING btree ("mission_id");