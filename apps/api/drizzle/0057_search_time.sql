ALTER TABLE "participations" ADD COLUMN "searching_since" timestamp with time zone;--> statement-breakpoint
-- The default comes after the column: an older participation stays null, "not counted", instead of 0.
ALTER TABLE "participations" ADD COLUMN "searched_seconds" integer;--> statement-breakpoint
ALTER TABLE "participations" ALTER COLUMN "searched_seconds" SET DEFAULT 0;--> statement-breakpoint
-- Start, Pause, Finish, a mission Pause, a move and an ended activity all change task_status: counting here misses none.
CREATE FUNCTION "count_search_time"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.task_status IS NOT DISTINCT FROM OLD.task_status THEN
      RETURN NEW;
    END IF;
    IF OLD.searching_since IS NOT NULL THEN
      NEW.searched_seconds := NEW.searched_seconds + floor(extract(epoch FROM now() - OLD.searching_since))::integer;
    END IF;
  END IF;
  NEW.searching_since := CASE WHEN NEW.task_status = 'searching' THEN now() END;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER "participations_search_time" BEFORE INSERT OR UPDATE OF "task_status" ON "participations"
  FOR EACH ROW EXECUTE FUNCTION "count_search_time"();
