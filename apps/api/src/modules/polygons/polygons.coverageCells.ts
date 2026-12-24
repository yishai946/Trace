import {
  cellKey,
  cellsAlongPath,
  isCellInside,
  filterTrack,
  type CoveragePoint,
  type HexCell,
  type LngLat,
  type Polygon,
} from '@trace/geo';
import { PointGeometry, PolygonGeometry, type CoverageCell, type PolygonCoverageCells } from '@trace/schemas';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { polygonCells, polygons } from '../../db/schema';

/** A polygon's hex grid: where it is anchored. Its cells are not listed: a large polygon has tens of thousands. */
export interface Grid {
  origin: LngLat;
}

/** A covered cell with the first and last time (ms) a searcher was seen moving through it. */
export interface CoveredCell {
  cell: HexCell;
  firstAt: number;
  lastAt: number;
}

/** The grid of a polygon: anchored at its saved origin, or its first vertex before one was saved. */
export function gridOf(polygon: Polygon, storedOrigin: string | null): Grid {
  return { origin: originOf(polygon, storedOrigin) };
}

export function originOf(polygon: Polygon, storedOrigin: string | null): LngLat {
  if (storedOrigin) return PointGeometry.parse(JSON.parse(storedOrigin)).coordinates;
  const [lng, lat] = polygon.coordinates[0]?.[0] ?? [0, 0];
  return [lng ?? 0, lat ?? 0];
}

/** How far a new polygon looks for a grid to share: well beyond one search area, far below where the projection drifts. */
const SHARED_GRID_RADIUS_METERS = 20_000;

/**
 * The grid origin a polygon gets when it is first searched: the one of the nearest polygon that already has one, so
 * that two areas over the same ground (another mission, a redrawn area) share one lattice and a walk repeated over it
 * lands on the same hexes. Its own first vertex only when there is none near.
 */
export async function chooseOrigin(tx: Tx, polygon: Polygon): Promise<LngLat> {
  const own = originOf(polygon, null);
  // One at a time, until this transaction saves the origin: two first searches over the same ground must not both
  // find no origin and each keep its own. Only a polygon's first batch comes here, so the wait is rare and short.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('polygons.grid_origin'))`);
  const here = sql`ST_SetSRID(ST_MakePoint(${own[0]}, ${own[1]}), 4326)::geography`;
  const [nearest] = await tx
    .select({ origin: asGeoJson(polygons.gridOrigin) })
    .from(polygons)
    .where(
      and(
        isNotNull(polygons.gridOrigin),
        sql`ST_DWithin(${polygons.gridOrigin}::geography, ${here}, ${SHARED_GRID_RADIUS_METERS})`,
      ),
    )
    .orderBy(sql`ST_Distance(${polygons.gridOrigin}::geography, ${here})`, polygons.createdAt)
    .limit(1);
  return nearest ? PointGeometry.parse(JSON.parse(nearest.origin)).coordinates : own;
}

/** The consecutive Searching points of a route; a safety point ends the stretch before it. */
function searchStretches(points: readonly CoveragePoint[]): CoveragePoint[][] {
  const stretches: CoveragePoint[][] = [];
  let stretch: CoveragePoint[] = [];
  for (const point of [...points].sort((a, b) => a.recordedAt - b.recordedAt)) {
    if (point.context === 'search') {
      stretch.push(point);
    } else if (stretch.length > 0) {
      stretches.push(stretch);
      stretch = [];
    }
  }
  if (stretch.length > 0) stretches.push(stretch);
  return stretches;
}

/**
 * The cells of the polygon the points cover (UC-S02): the Searching points are filtered into the runs the searcher
 * really moved along (`filterTrack`), and each step of a run covers the cells near it. Standing still covers nothing
 * new. Cells beyond the polygon's edge are returned too and only counted while they lie inside it, so reshaping the
 * polygon later needs no recount.
 */
export function coveredCells(grid: Grid, points: readonly CoveragePoint[]): CoveredCell[] {
  const found = new Map<string, CoveredCell>();
  for (const stretch of searchStretches(points)) {
    for (const run of filterTrack(stretch)) {
      run.forEach((from, i) => {
        const to = run[i + 1];
        if (!to) return;
        for (const cell of cellsAlongPath(grid.origin, [from.position, to.position])) {
          const key = cellKey(cell);
          const known = found.get(key);
          found.set(key, {
            cell,
            firstAt: Math.min(known?.firstAt ?? from.recordedAt, from.recordedAt),
            lastAt: Math.max(known?.lastAt ?? to.recordedAt, to.recordedAt),
          });
        }
      });
    }
  }
  return [...found.values()];
}

const CHUNK = 1000;

/**
 * Saves the cells a searcher covered; a cell already theirs only widens its first and last time. Returns how many cells
 * were new for the searcher, which is when the map and the Coverage can change.
 */
export async function saveCells(
  tx: Tx,
  { polygonId, participationId, cells }: { polygonId: string; participationId: string; cells: readonly CoveredCell[] },
): Promise<number> {
  let added = 0;
  for (let i = 0; i < cells.length; i += CHUNK) {
    const rows = await tx
      .insert(polygonCells)
      .values(
        cells.slice(i, i + CHUNK).map(({ cell, firstAt, lastAt }) => ({
          polygonId,
          participationId,
          q: cell.q,
          r: cell.r,
          firstAt: new Date(firstAt),
          lastAt: new Date(lastAt),
        })),
      )
      .onConflictDoUpdate({
        target: [polygonCells.polygonId, polygonCells.q, polygonCells.r, polygonCells.participationId],
        set: {
          firstAt: sql`least(${polygonCells.firstAt}, excluded.first_at)`,
          lastAt: sql`greatest(${polygonCells.lastAt}, excluded.last_at)`,
        },
      })
      // xmax is 0 on a row the statement inserted, not on one it updated.
      .returning({ inserted: sql<boolean>`xmax = 0` });
    added += rows.filter((row) => row.inserted).length;
  }
  return added;
}

/**
 * How many different cells inside the polygon were covered, by anyone. Only the covered cells are tested, so the cost
 * follows what was searched, not the polygon's size.
 */
export async function countCoveredCells(
  tx: Tx,
  { polygonId, polygon, grid }: { polygonId: string; polygon: Polygon; grid: Grid },
): Promise<number> {
  const rows = await tx
    .selectDistinct({ q: polygonCells.q, r: polygonCells.r })
    .from(polygonCells)
    .where(eq(polygonCells.polygonId, polygonId));
  return rows.filter((cell) => isCellInside(grid.origin, cell, polygon)).length;
}

/** Each of the mission's polygons with its grid origin and the cells covered so far, with the searchers each had (only for the commander). */
export async function listCoverageCells(
  db: Db,
  missionId: string,
  { withSearchers }: { withSearchers: boolean },
): Promise<PolygonCoverageCells[]> {
  const rows = await db
    .select({ id: polygons.id, geometry: asGeoJson(polygons.geometry), gridOrigin: asGeoJson(polygons.gridOrigin) })
    .from(polygons)
    .where(and(eq(polygons.missionId, missionId), isNull(polygons.deletedAt)));
  const covered = await db
    .select({
      polygonId: polygonCells.polygonId,
      q: polygonCells.q,
      r: polygonCells.r,
      visitors: sql<number>`count(*)::int`,
      participantIds: sql<
        string[]
      >`array_agg(${polygonCells.participationId} order by ${polygonCells.participationId})`,
    })
    .from(polygonCells)
    .innerJoin(polygons, eq(polygons.id, polygonCells.polygonId))
    .where(and(eq(polygons.missionId, missionId), isNull(polygons.deletedAt)))
    .groupBy(polygonCells.polygonId, polygonCells.q, polygonCells.r);
  const byPolygon = new Map<string, CoverageCell[]>();
  for (const { polygonId, participantIds, ...cell } of covered) {
    const list = byPolygon.get(polygonId) ?? [];
    // Who covered a cell is for the commander only: it would show a searcher where the others walked (decision 32).
    list.push({ ...cell, participantIds: withSearchers ? participantIds : [] });
    byPolygon.set(polygonId, list);
  }
  return rows.map((row) => ({
    polygonId: row.id,
    origin: originOf(PolygonGeometry.parse(JSON.parse(row.geometry)), row.gridOrigin),
    cells: byPolygon.get(row.id) ?? [],
  }));
}
