import { isActiveInPolygon, routeWeightOf } from '@trace/domain';
import {
  areaSquareMeters,
  boundsOf,
  fromItm,
  HEX_AREA_SQUARE_METERS,
  hexCenter,
  isCellInside,
  isInsidePolygon,
  scanRoutes,
  toItm,
  type LngLat,
  type TerrainSample,
} from '@trace/geo';
import {
  SCAN_SPACING_MIN_METERS,
  type Participant,
  type PolygonGeometry,
  type ScanRoutesProposal,
} from '@trace/schemas';
import { eq, sql } from 'drizzle-orm';
import type { Db } from '../../db';
import { asGeoJson, SRID } from '../../db/geometry';
import { polygonCells, polygons } from '../../db/schema';
import { AppError, notFound } from '../../errors';
import { listParticipants, type ParticipantReadDeps } from '../participants/participants.read';
import { listPolygons, lockActiveMission } from '../polygons/polygons.service';
import { originOf } from '../polygons/polygons.coverageCells';
import { terrainAtPoints } from '../terrain';

/** At most this many terrain samples for one proposal: enough for the slope and cover, fast to read. */
const TERRAIN_SAMPLES_MAX = 2000;
const TERRAIN_SAMPLE_MIN_METERS = 25;

/** Points on a square grid inside the polygon, at least 25 m apart and no more than the cap. */
function samplePoints(polygon: PolygonGeometry): LngLat[] {
  const [west, south, east, north] = boundsOf(polygon);
  const sw = toItm([west, south]);
  const ne = toItm([east, north]);
  const width = ne.easting - sw.easting;
  const height = ne.northing - sw.northing;
  const step = Math.max(TERRAIN_SAMPLE_MIN_METERS, Math.sqrt((width * height) / TERRAIN_SAMPLES_MAX));
  const points: LngLat[] = [];
  for (let e = sw.easting + step / 2; e < ne.easting; e += step)
    for (let n = sw.northing + step / 2; n < ne.northing; n += step) {
      const point = fromItm({ easting: e, northing: n });
      if (isInsidePolygon(point, polygon)) points.push(point);
    }
  return points;
}

async function terrainOf(db: Db, polygon: PolygonGeometry): Promise<TerrainSample[]> {
  const points = samplePoints(polygon);
  const terrain = await terrainAtPoints(db, points);
  return points.map((position, i) => ({
    position,
    elevationM: terrain[i]?.elevationM ?? null,
    slopeDeg: terrain[i]?.slopeDeg ?? null,
    landCover: terrain[i]?.landCover ?? null,
  }));
}

/**
 * The cells of the polygon already searched, by anyone (#1049): their centers, and the share of the polygon they cover.
 * A new split leaves them out, so nobody is sent over ground that was covered.
 */
async function coveredOf(db: Db, polygonId: string, geometry: PolygonGeometry) {
  const [row] = await db
    .select({ origin: asGeoJson(polygons.gridOrigin) })
    .from(polygons)
    .where(eq(polygons.id, polygonId));
  const origin = originOf(geometry, row?.origin ?? null);
  const cells = await db
    .selectDistinct({ q: polygonCells.q, r: polygonCells.r })
    .from(polygonCells)
    .where(eq(polygonCells.polygonId, polygonId));
  const inside = cells.filter((cell) => isCellInside(origin, cell, geometry));
  const share = Math.min(1, (inside.length * HEX_AREA_SQUARE_METERS) / areaSquareMeters(geometry));
  return { centers: inside.map((cell) => hexCenter(origin, cell)), share };
}

/** How near a trail or a road the polygon edge must pass for a searcher to walk in from there, meters (#670). */
const ACCESS_METERS = 50;
/** How finely the polygon edge is checked for a trail or a road, meters. */
const ACCESS_STEP_METERS = 25;

/**
 * Points of the polygon edge within reach of a trail or a road from OpenStreetMap (#670): every route then starts and
 * ends there. None where the terrain layers have no trail or road near the polygon.
 */
async function accessPointsOf(db: Db, polygon: PolygonGeometry): Promise<LngLat[]> {
  const rows = await db.execute<{ lng: number; lat: number }>(sql`
    with edge as (
      select (ST_DumpPoints(ST_Segmentize(ST_ExteriorRing(
        ST_Transform(ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(polygon)}), ${SRID}::int), 2039)
      ), ${ACCESS_STEP_METERS}::float8))).geom as geom
    )
    select ST_X(ST_Transform(e.geom, ${SRID}::int)) as lng, ST_Y(ST_Transform(e.geom, ${SRID}::int)) as lat
    from edge e
    where exists (select 1 from terrain.trails t where ST_DWithin(t.geom, e.geom, ${ACCESS_METERS}::float8))
       or exists (select 1 from terrain.roads r where ST_DWithin(r.geom, e.geom, ${ACCESS_METERS}::float8))`);
  return rows.map((row) => [row.lng, row.lat]);
}

/** A polygon on the mission's active map; 404 for one deleted or of another mission. */
export async function polygonOf(db: Db, missionId: string, polygonId: string) {
  const polygon = (await listPolygons(db, missionId)).find((p) => p.id === polygonId);
  if (!polygon) throw notFound('Polygon');
  return polygon;
}

/** The searchers assigned to the polygon now, by callsign. A route needs at least one: a single searcher gets the whole polygon. */
export async function searchersOfPolygon(
  deps: ParticipantReadDeps,
  missionId: string,
  polygonId: string,
): Promise<Participant[]> {
  const assigned = (await listParticipants(deps, missionId)).filter((p) => isActiveInPolygon(p, polygonId));
  if (assigned.length < 1) {
    throw new AppError(409, 'TOO_FEW_SEARCHERS', 'A scan route needs at least one searcher in the polygon');
  }
  return assigned;
}

/**
 * What TRACE suggests for the polygon (#605 step 1): one scan route per assigned searcher (#604), on the ground the
 * terrain layers know, a fitter searcher walking longer (UC-F18). Nothing is saved.
 */
export async function proposeScanRoutes(
  deps: ParticipantReadDeps,
  input: { missionId: string; polygonId: string; spacingMeters?: number },
): Promise<ScanRoutesProposal> {
  // Routes are proposed only where they can be approved: an active mission (like any polygon change).
  await deps.db.transaction((tx) => lockActiveMission(tx, input.missionId));
  const polygon = await polygonOf(deps.db, input.missionId, input.polygonId);
  const searchers = await searchersOfPolygon(deps, input.missionId, input.polygonId);
  const covered = await coveredOf(deps.db, input.polygonId, polygon.geometry);
  const routes = scanRoutes({
    polygon: polygon.geometry,
    covered: covered.centers,
    searchers: searchers.map((s) => ({ id: s.id, weight: routeWeightOf(s.fieldProfile?.fitness ?? null) })),
    terrain: await terrainOf(deps.db, polygon.geometry),
    accessPoints: await accessPointsOf(deps.db, polygon.geometry),
    spacingMeters: input.spacingMeters,
    minSpacingMeters: SCAN_SPACING_MIN_METERS,
  });
  // A trail lays a few more stripes so they split evenly (#670): the spacing to the decimeter is enough to show.
  const spacing = routes.features[0]?.properties.spacingMeters;
  // Water and steep ground take no stripe: a polygon with too little ground left cannot be split between everyone.
  if (routes.features.length === 0 || routes.features.some((f) => f.geometry.coordinates.length === 0)) {
    throw new AppError(
      409,
      'NO_WALKABLE_GROUND',
      'The polygon has too little ground left (water, steep or already searched) to give every searcher a route',
    );
  }
  return {
    polygonId: input.polygonId,
    spacingMeters: spacing === undefined ? (input.spacingMeters ?? 0) : Math.round(spacing * 10) / 10,
    blockedShare: routes.blockedShare,
    unknownShare: routes.unknownShare,
    coveredShare: covered.share,
    routes: routes.features.map(({ geometry, properties }) => ({
      participantId: properties.searcherId,
      route: {
        type: 'MultiLineString',
        coordinates: geometry.coordinates.map((line) => line.map(([lng = 0, lat = 0]) => [lng, lat])),
      },
      walkSeconds: properties.walkSeconds,
      lengthMeters: properties.lengthMeters,
      meanGradePercent: properties.meanGradePercent,
    })),
  };
}
