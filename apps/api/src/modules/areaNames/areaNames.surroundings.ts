import type { AreaSurroundings, NamedLine, NearbyPlace } from '@trace/domain';
import type { LngLatPolygon } from '@trace/geo';
import { sql } from 'drizzle-orm';
import type { Db } from '../../db';

/** A road or stream this close to the border counts as running along the area, in meters. */
const BORDER_METERS = 50;
/** How far a settlement is still a landmark, in meters. */
const PLACE_METERS = 4000;

interface AreaRow extends Record<string, unknown> {
  across: number;
  lkp_distance: number | null;
  lkp_bearing: number | null;
  places: NearbyPlace[] | null;
  lines: NamedLine[] | null;
}

/** What the stored map data has around each area: named places, roads and streams, and the last known point. */
export async function surroundingsOf(
  db: Db,
  missionId: string,
  polygons: readonly LngLatPolygon[],
): Promise<AreaSurroundings[]> {
  const input = JSON.stringify(polygons.map((geometry, i) => ({ i, geometry: JSON.stringify(geometry) })));
  const rows = await db.execute<AreaRow>(sql`
    with areas as materialized (
      select i, geom, ST_Buffer(geom, ${BORDER_METERS}) as around
      from jsonb_to_recordset(${input}::jsonb) as x(i int, geometry text)
      cross join lateral (select ST_Transform(ST_SetSRID(ST_GeomFromGeoJSON(x.geometry), 4326), 2039) as geom) g
    ), lkp as (
      select ST_Transform(position, 2039) as geom from lkp_points
      where mission_id = ${missionId} order by created_at desc limit 1
    )
    select
      sqrt(ST_Area(a.geom)) as across,
      ST_Distance(lkp.geom, ST_Centroid(a.geom)) as lkp_distance,
      coalesce(degrees(ST_Azimuth(lkp.geom, ST_Centroid(a.geom))), 0) as lkp_bearing,
      (select jsonb_agg(jsonb_build_object(
          'name', p.name,
          'distanceMeters', ST_Distance(p.geom, a.geom),
          'bearingDegrees', coalesce(degrees(ST_Azimuth(p.geom, ST_Centroid(a.geom))), 0)))
        from terrain.places p where p.name is not null and ST_DWithin(p.geom, a.geom, ${PLACE_METERS})) as places,
      (select jsonb_agg(jsonb_build_object('name', l.name, 'insideMeters', l.meters))
        from (
          -- How far the line reaches across the area, not its summed length: a divided road has two carriageways.
          select f.name, ST_MaxDistance(ST_Collect(ST_Intersection(f.geom, a.around)),
            ST_Collect(ST_Intersection(f.geom, a.around))) as meters
          from (
            select name, geom from terrain.roads where name is not null
            union all select name, geom from terrain.waterways where name is not null
          ) f
          where ST_DWithin(f.geom, a.geom, ${BORDER_METERS})
          group by f.name
        ) l) as lines
    from areas a left join lkp on true
    order by a.i`);
  return rows.map((row) => ({
    acrossMeters: row.across,
    places: row.places ?? [],
    lines: row.lines ?? [],
    fromLkp:
      row.lkp_distance === null ? null : { distanceMeters: row.lkp_distance, bearingDegrees: row.lkp_bearing ?? 0 },
  }));
}
