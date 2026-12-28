-- The cells of versions that are not the latest ready map of their mission: nothing reads them.
delete from probability_cells where map_id not in (
  select distinct on (mission_id) id from probability_maps
  where status = 'ready' order by mission_id, version desc);
--> statement-breakpoint
-- The postgis/postgis image installs these into the database, and nothing here uses them.
drop extension if exists postgis_tiger_geocoder;
--> statement-breakpoint
drop extension if exists postgis_topology;
--> statement-breakpoint
drop extension if exists fuzzystrmatch;
