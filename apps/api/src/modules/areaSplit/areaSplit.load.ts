import { cellSamplePoints } from './areaSplit.samples';
import { bboxContains, hexCenter, type BlockLine, type GeoBbox, type LngLat, type LngLatPolygon } from '@trace/geo';
import { and, eq, gte, isNull, sql } from 'drizzle-orm';
import type { Db } from '../../db';
import { polygons, probabilityCells } from '../../db/schema';
import { selectPolygons, toPolygon } from '../polygons/polygons.read';
import { coverOf, slopeOf } from '../probability/features';
import { terrainAtPoints, type Terrain } from '../terrain';
import type { ProposalCell } from './areaSplit.propose';
import { cellTouches } from './areaSplit.touch';

/**
 * The roads, tracks and streams a team recognises as the edge of its area: every search area lies between them. Motorways
 * to residential streets, field tracks, and rivers to ditches. Service roads and footpaths are left out: they would cut a
 * town or a park into pieces too small to search.
 */
const GROUND_ROADS = [
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'living_street',
];
const GROUND_TRAILS = ['track'];
/** A motorway, a trunk road, a river or a canal is never crossed by an area; a main road or a stream only when there is no other way. */
const HARD_KINDS = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link', 'river', 'canal']);
const SOFT_KINDS = new Set(['primary', 'primary_link', 'stream']);
const rankOf = (kind: string) => (HARD_KINDS.has(kind) ? 3 : SOFT_KINDS.has(kind) ? 2 : 1);
const GROUND_WATERWAYS = ['river', 'canal', 'stream', 'drain', 'ditch', 'wadi'];

/** More buildings than this in the box are not read: the built-up land is clear long before. */
const MAX_BUILDINGS = 60_000;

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
): Promise<{ free: MapCell[]; held: number; areas: LngLatPolygon[] }> {
  const rows = await selectPolygons(db).where(and(eq(polygons.missionId, missionId), isNull(polygons.deletedAt)));
  const areas = rows.map((row) => toPolygon(row).geometry);
  const free = cells.filter((cell) => !areas.some((area) => cellTouches(area, origin, cell, size)));
  return { free, held: cells.length - free.length, areas };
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
  kind: string;
}

interface PointRow extends Record<string, unknown> {
  lng: number;
  lat: number;
}

const kindsIn = (kinds: readonly string[]) =>
  sql.join(
    kinds.map((kind) => sql`${kind}`),
    sql`, `,
  );

/** The roads, tracks and streams that touch the box (`GROUND_ROADS`, `GROUND_TRAILS`, `GROUND_WATERWAYS`), as lines of longitude and latitude. */
export async function groundLines(
  db: Db,
  [west, south, east, north]: [number, number, number, number],
): Promise<BlockLine[]> {
  const box = sql`ST_Transform(ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326), 2039)`;
  const rows = await db.execute<LineRow>(sql`
    select kind, ST_AsGeoJSON(ST_Transform((ST_Dump(geom)).geom, 4326)) as line from terrain.roads
      where kind in (${kindsIn(GROUND_ROADS)}) and geom && ${box}
    union all
    select kind, ST_AsGeoJSON(ST_Transform((ST_Dump(geom)).geom, 4326)) as line from terrain.trails
      where kind in (${kindsIn(GROUND_TRAILS)}) and geom && ${box}
    union all
    select kind, ST_AsGeoJSON(ST_Transform((ST_Dump(geom)).geom, 4326)) as line from terrain.waterways
      where kind in (${kindsIn(GROUND_WATERWAYS)}) and geom && ${box}
  `);
  return [...rows].flatMap((row): BlockLine[] => {
    const parsed: unknown = JSON.parse(row.line);
    const coordinates =
      typeof parsed === 'object' && parsed !== null && 'coordinates' in parsed ? parsed.coordinates : null;
    return Array.isArray(coordinates)
      ? [{ points: coordinates.flatMap((p): LngLat[] => (isLngLat(p) ? [[p[0], p[1]]] : [])), rank: rankOf(row.kind) }]
      : [];
  });
}

/** A point in each building that touches the box, as longitude and latitude. */
export async function buildingPoints(
  db: Db,
  [west, south, east, north]: [number, number, number, number],
): Promise<LngLat[]> {
  const box = sql`ST_Transform(ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326), 2039)`;
  const rows = await db.execute<PointRow>(sql`
    select ST_X(point) as lng, ST_Y(point) as lat
      from (select ST_Transform(ST_PointOnSurface(geom), 4326) as point from terrain.buildings
        where geom && ${box} order by osm_id limit ${MAX_BUILDINGS}) as found
  `);
  return [...rows].map((row): LngLat => [Number(row.lng), Number(row.lat)]);
}

const isLngLat = (value: unknown): value is [number, number] =>
  Array.isArray(value) && typeof value[0] === 'number' && typeof value[1] === 'number';
