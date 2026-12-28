import { cellSamplePoints } from './areaSplit.samples';
import { bboxContains, hexCenter, type GeoBbox, type LngLat } from '@trace/geo';
import { and, eq, gte, isNull, sql } from 'drizzle-orm';
import type { Db } from '../../db';
import { polygons, probabilityCells } from '../../db/schema';
import { selectPolygons, toPolygon } from '../polygons/polygons.read';
import { coverOf, slopeOf } from '../probability/features';
import { terrainAtPoints, type Terrain } from '../terrain';
import type { ProposalCell } from './areaSplit.propose';
import { cellTouches } from './areaSplit.touch';

/** Roads and rivers that are a barrier: a team does not cross a motorway or a river to reach the next cell. */
const BARRIER_ROADS = ['motorway', 'motorway_link', 'trunk', 'trunk_link'];
const BARRIER_WATERWAYS = ['river', 'canal'];

/** Points read from the terrain layers in one query, so a large level does not hold them all at once. */
const TERRAIN_CHUNK = 20_000;

interface MapCell {
  q: number;
  r: number;
  p: number;
}

/** The cells of a map whose probability now is at least `minProbability`: the level the commander picked. */
/** At most `limit` cells are read, so a level far too large is not loaded whole to be refused. */
export function readLevelCells(db: Db, mapId: string, minProbability: number, limit: number): Promise<MapCell[]> {
  return db
    .select({ q: probabilityCells.q, r: probabilityCells.r, p: probabilityCells.pCurrent })
    .from(probabilityCells)
    .where(and(eq(probabilityCells.mapId, mapId), gte(probabilityCells.pCurrent, minProbability)))
    .limit(limit);
}

/** Splits the cells into those inside a search area the mission already has and the free ones. */
export async function freeCells(
  db: Db,
  missionId: string,
  { origin, size }: { origin: LngLat; size: number },
  cells: readonly MapCell[],
): Promise<{ free: MapCell[]; held: number }> {
  const rows = await selectPolygons(db).where(and(eq(polygons.missionId, missionId), isNull(polygons.deletedAt)));
  const areas = rows.map((row) => toPolygon(row).geometry);
  const free = cells.filter((cell) => !areas.some((area) => cellTouches(area, origin, cell, size)));
  return { free, held: cells.length - free.length };
}

/**
 * The land cover and mean slope of each cell, from the middle of the cell and six points around it. `loaded` is the box
 * whose terrain the mission has (null when none): a cell outside it, or with no data, is `unmapped`.
 */
export async function terrainOfCells(
  db: Db,
  { origin, size, loaded }: { origin: LngLat; size: number; loaded: GeoBbox | null },
  cells: readonly MapCell[],
): Promise<ProposalCell[]> {
  const isLoaded = ([lng, lat]: LngLat) =>
    loaded !== null && bboxContains(loaded, { west: lng, south: lat, east: lng, north: lat });
  const samples = cells.map((cell) => cellSamplePoints(hexCenter(origin, cell, size), size));
  const points = samples.flat();
  const terrain: Terrain[] = [];
  for (let from = 0; from < points.length; from += TERRAIN_CHUNK) {
    terrain.push(...(await terrainAtPoints(db, points.slice(from, from + TERRAIN_CHUNK))));
  }
  let at = 0;
  return cells.map((cell, index) => {
    const count = samples[index]?.length ?? 1;
    const own = terrain.slice(at, at + count);
    at += count;
    const landCover = coverOf(own);
    const slopeMeanDeg = slopeOf(own)?.meanDeg ?? null;
    const unmapped = !isLoaded(hexCenter(origin, cell, size)) || (landCover === null && slopeMeanDeg === null);
    return { ...cell, landCover, slopeMeanDeg, unmapped };
  });
}

interface LineRow extends Record<string, unknown> {
  line: string;
}

/** The barrier lines (motorways, rivers) that touch the box, as lines of longitude and latitude. */
export async function barrierLines(
  db: Db,
  [west, south, east, north]: [number, number, number, number],
): Promise<LngLat[][]> {
  const box = sql`ST_Transform(ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326), 2039)`;
  const rows = await db.execute<LineRow>(sql`
    select ST_AsGeoJSON(ST_Transform((ST_Dump(geom)).geom, 4326)) as line from terrain.roads
      where kind in (${sql.join(
        BARRIER_ROADS.map((kind) => sql`${kind}`),
        sql`, `,
      )}) and geom && ${box}
    union all
    select ST_AsGeoJSON(ST_Transform((ST_Dump(geom)).geom, 4326)) as line from terrain.waterways
      where kind in (${sql.join(
        BARRIER_WATERWAYS.map((kind) => sql`${kind}`),
        sql`, `,
      )}) and geom && ${box}
  `);
  return [...rows].flatMap((row) => {
    const parsed: unknown = JSON.parse(row.line);
    const coordinates =
      typeof parsed === 'object' && parsed !== null && 'coordinates' in parsed ? parsed.coordinates : null;
    return Array.isArray(coordinates)
      ? [coordinates.flatMap((p): LngLat[] => (isLngLat(p) ? [[p[0], p[1]]] : []))]
      : [];
  });
}

const isLngLat = (value: unknown): value is [number, number] =>
  Array.isArray(value) && typeof value[0] === 'number' && typeof value[1] === 'number';
