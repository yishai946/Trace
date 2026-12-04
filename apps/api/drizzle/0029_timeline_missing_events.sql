ALTER TYPE "public"."timeline_event_type" ADD VALUE 'search.finished' BEFORE 'report.submitted';--> statement-breakpoint
ALTER TYPE "public"."timeline_event_type" ADD VALUE 'polygon.renamed' BEFORE 'report.submitted';--> statement-breakpoint
ALTER TYPE "public"."timeline_event_type" ADD VALUE 'participant.assigned' BEFORE 'report.submitted';--> statement-breakpoint
ALTER TYPE "public"."timeline_event_type" ADD VALUE 'participant.joined' BEFORE 'report.submitted';--> statement-breakpoint
ALTER TYPE "public"."timeline_event_type" ADD VALUE 'participant.ended' BEFORE 'report.submitted';--> statement-breakpoint
ALTER TYPE "public"."timeline_event_type" ADD VALUE 'message.sent' BEFORE 'report.submitted';