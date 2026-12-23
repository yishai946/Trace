import { isActiveInPolygon, routeWeightOf } from '@trace/domain';
import { boundsOf, fromItm, isInsidePolygon, scanRoutes, toItm, type LngLat, type TerrainSample } from '@trace/geo';
import type { Participant, PolygonGeometry, ScanRoutesProposal } from '@trace/schemas';
import type { Db } from '../../db';
import { AppError, notFound } from '../../errors';
import { listParticipants, type ParticipantReadDeps } from '../participants/participants.read';
import { listPolygons, lockActiveMission } from '../polygons/polygons.service';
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

/** A polygon on the mission's active map; 404 for one deleted or of another mission. */
export async function polygonOf(db: Db, missionId: string, polygonId: string) {
  const polygon = (await listPolygons(db, missionId)).find((p) => p.id === polygonId);
  if (!polygon) throw notFound('Polygon');
  return polygon;
}

/** The searchers assigned to the polygon now, by callsign. Splitting needs at least two (UC-C27). */
export async function searchersOfPolygon(
  deps: ParticipantReadDeps,
  missionId: string,
  polygonId: string,
): Promise<Participant[]> {
  const assigned = (await listParticipants(deps, missionId)).filter((p) => isActiveInPolygon(p, polygonId));
  if (assigned.length < 2) {
    throw new AppError(409, 'TOO_FEW_SEARCHERS', 'Splitting into routes needs at least two searchers in the polygon');
  }
  return assigned;
}

/**
 * What TRACE suggests for the polygon (UC-C27 step 1): one scan route per assigned searcher (#604), on the ground the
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
  const routes = scanRoutes({
    polygon: polygon.geometry,
    searchers: searchers.map((s) => ({ id: s.id, weight: routeWeightOf(s.fieldProfile?.fitness ?? null) })),
    terrain: await terrainOf(deps.db, polygon.geometry),
    spacingMeters: input.spacingMeters,
  });
  return {
    polygonId: input.polygonId,
    spacingMeters: routes.features[0]?.properties.spacingMeters ?? input.spacingMeters ?? 0,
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
