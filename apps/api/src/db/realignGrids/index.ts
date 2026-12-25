import { distanceMeters, hexCenter, hexOfPoint, type LngLat } from '@trace/geo';
import { PointGeometry } from '@trace/schemas';
import { asc, eq, sql } from 'drizzle-orm';
import type { Db } from '..';
import { refreshCoverage } from '../../modules/polygons/polygons.coverage';
import { asGeoJson } from '../geometry';
import { polygonCells, polygons } from '../schema';

/** Areas this close share one grid, as `chooseOrigin` gives new areas (polygons.coverageCells). */
const SHARED_GRID_RADIUS_METERS = 20_000;

interface StoredCell {
  q: number;
  r: number;
  participationId: string;
  firstAt: Date;
  lastAt: Date;
}

/** The old cells are kept here before they are replaced, so a realignment can be undone by hand. */
async function ensureBackupTable(db: Db): Promise<void> {
  await db.execute(sql`
    create table if not exists polygon_cells_realigned (
      polygon_id uuid not null, old_lng double precision not null, old_lat double precision not null,
      q integer not null, r integer not null, participation_id uuid not null,
      first_at timestamptz not null, last_at timestamptz not null, realigned_at timestamptz not null default now())`);
}

/** The same ground on a new grid: each cell goes to the cell of the new grid that holds its old center. */
function moveCells(cells: readonly StoredCell[], from: LngLat, to: LngLat): StoredCell[] {
  const moved = new Map<string, StoredCell>();
  for (const cell of cells) {
    const target = hexOfPoint(to, hexCenter(from, cell));
    const key = `${target.q},${target.r},${cell.participationId}`;
    const known = moved.get(key);
    moved.set(key, {
      ...cell,
      ...target,
      firstAt: known && known.firstAt < cell.firstAt ? known.firstAt : cell.firstAt,
      lastAt: known && known.lastAt > cell.lastAt ? known.lastAt : cell.lastAt,
    });
  }
  return [...moved.values()];
}

async function realignPolygon(db: Db, polygonId: string, from: LngLat, to: LngLat): Promise<void> {
  await db.transaction(async (tx) => {
    const cells = await tx.select().from(polygonCells).where(eq(polygonCells.polygonId, polygonId));
    for (const cell of cells) {
      await tx.execute(sql`
        insert into polygon_cells_realigned (polygon_id, old_lng, old_lat, q, r, participation_id, first_at, last_at)
        values (${polygonId}, ${from[0]}, ${from[1]}, ${cell.q}, ${cell.r}, ${cell.participationId}, ${cell.firstAt.toISOString()}::timestamptz, ${cell.lastAt.toISOString()}::timestamptz)`);
    }
    await tx.delete(polygonCells).where(eq(polygonCells.polygonId, polygonId));
    const moved = moveCells(cells, from, to);
    for (let i = 0; i < moved.length; i += 1000) {
      await tx.insert(polygonCells).values(moved.slice(i, i + 1000).map((cell) => ({ ...cell, polygonId })));
    }
    await tx
      .update(polygons)
      .set({ gridOrigin: { type: 'Point', coordinates: to } })
      .where(eq(polygons.id, polygonId));
    await refreshCoverage(tx, polygonId);
  });
}

/**
 * Puts the areas that lie over the same ground on one grid. Before this, each area was anchored at its own first
 * vertex, so a walk repeated in a second area drew a second hex lattice, offset from the first. The oldest area of a
 * neighbourhood keeps its origin; each later one within 20 km moves to it, and its covered cells move to the cells of
 * the shared grid that hold their centers (a cell shifts by less than its width). Runs after the migrations and is
 * harmless to repeat: an area already on the shared origin is left alone. The replaced cells are kept in
 * `polygon_cells_realigned`. Returns how many areas moved.
 */
export async function realignGrids(db: Db): Promise<number> {
  const rows = await db
    .select({ id: polygons.id, origin: asGeoJson(polygons.gridOrigin), deletedAt: polygons.deletedAt })
    .from(polygons)
    .where(sql`${polygons.gridOrigin} is not null`)
    .orderBy(asc(polygons.createdAt), asc(polygons.id));
  const shared: LngLat[] = [];
  const moves: { id: string; from: LngLat; to: LngLat }[] = [];
  for (const row of rows) {
    const origin = PointGeometry.parse(JSON.parse(row.origin ?? 'null')).coordinates;
    const nearest = shared
      .map((candidate) => ({ candidate, distance: distanceMeters(origin, candidate) }))
      .filter(({ distance }) => distance <= SHARED_GRID_RADIUS_METERS)
      .sort((a, b) => a.distance - b.distance)[0];
    if (!nearest) shared.push(origin);
    else if (nearest.distance > 0 && !row.deletedAt) moves.push({ id: row.id, from: origin, to: nearest.candidate });
  }
  if (moves.length === 0) return 0;
  await ensureBackupTable(db);
  for (const { id, from, to } of moves) await realignPolygon(db, id, from, to);
  return moves.length;
}
