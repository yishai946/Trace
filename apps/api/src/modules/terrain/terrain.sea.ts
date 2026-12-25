import { sql } from 'drizzle-orm';
import type { Db } from '../../db';
import type { TerrainPoint } from './terrain.distances';

/** Farther than this from every coast, a point is on land (the seas of Israel lie along its coasts). */
const COAST_REACH_METERS = 20_000;

interface SeaRow extends Record<string, unknown> {
  sea: boolean | null;
}

/**
 * Whether each WGS84 point lies in the sea, in the order given. OSM draws a coastline with land on its left, so a point
 * is in the sea when it is on the right of the nearest stretch of coast, and within 20 km of it. `null` where no
 * coastline is imported (the answer is unknown, not "land").
 */
export async function seaAtPoints(db: Db, points: readonly TerrainPoint[]): Promise<(boolean | null)[]> {
  if (points.length === 0) return [];
  const input = JSON.stringify(points.map(({ lon, lat }) => ({ lon, lat })));
  const rows = await db.execute<SeaRow>(sql`
    with p as (
      select i, ST_Transform(ST_SetSRID(ST_MakePoint((e->>'lon')::float8, (e->>'lat')::float8), 4326), 2039) as geom
      from jsonb_array_elements(${input}::jsonb) with ordinality as x(e, i)
    ), near as (
      select p.i, p.geom as point, c.geom as coast
      from p left join lateral (
        select geom from terrain.coastline order by geom <-> p.geom limit 1
      ) c on true
    ), at as (
      select i, point, coast,
        ST_LineLocatePoint(coast, point) as f,
        least(1.0, 1.0 / greatest(ST_Length(coast), 1.0)) as step
      from near where coast is not null
    ), side as (
      select i, ST_Distance(coast, point) as meters,
        ST_LineInterpolatePoint(coast, greatest(0, f - step)) as a,
        ST_LineInterpolatePoint(coast, least(1, f + step)) as b,
        point
      from at
    )
    select near.i,
      case when side.i is null then null
        else side.meters <= ${COAST_REACH_METERS}
          and (ST_X(side.b) - ST_X(side.a)) * (ST_Y(side.point) - ST_Y(side.a))
            - (ST_Y(side.b) - ST_Y(side.a)) * (ST_X(side.point) - ST_X(side.a)) < 0
      end as sea
    from near left join side on side.i = near.i
    order by near.i
  `);
  return rows.map((row) => row.sea);
}
