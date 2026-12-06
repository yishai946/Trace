-- track_points is not dropped here: convertLegacyTracks (src/db/legacyTracks) turns its routes into hex cells after the migrations, then drops it (decision 103).
DROP TABLE "polygon_coverage" CASCADE;--> statement-breakpoint
ALTER TABLE "participations" ADD COLUMN "coverage_sample" jsonb;
