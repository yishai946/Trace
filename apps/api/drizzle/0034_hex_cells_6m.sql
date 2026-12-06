-- The hex cells grew from a 4 m to a 6 m circumradius: the stored cells no longer match the grid. They are counted
-- again from the stored routes (recountCells, after the migrations).
DELETE FROM "polygon_cells";--> statement-breakpoint
UPDATE "polygon_coverage" SET "cells_counted" = false;
