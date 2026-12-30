import { bboxContains, unionBbox, type GeoBbox } from '@trace/geo';
import { and, eq, sql } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { OSM_CHUNK_DEGREES } from './terrain.chunks';
import { missions, terrainLeases } from '../../db/schema';

export type TerrainLease = typeof terrainLeases.$inferSelect;

/** One key for every change of leases and every prune: they must not overlap, or a prune deletes ground a new lease just counted on. */
export const TERRAIN_LOCK = 855_001;

export const boxOf = (lease: Pick<TerrainLease, 'west' | 'south' | 'east' | 'north'>): GeoBbox => ({
  west: lease.west,
  south: lease.south,
  east: lease.east,
  north: lease.north,
});

export async function findLease(db: Db | Tx, missionId: string): Promise<TerrainLease | null> {
  const [lease] = await db.select().from(terrainLeases).where(eq(terrainLeases.missionId, missionId));
  return lease ?? null;
}

/**
 * Records that a mission needs the terrain of `needed`. The mission's box only grows (the union with what it had), so
 * a smaller need later never drops ground that was loaded for it. Returns the lease and whether the box got bigger
 * or was not `ready`, that is, whether something has to be loaded.
 */
export async function growLease(
  db: Db,
  missionId: string,
  needed: GeoBbox,
): Promise<{ lease: TerrainLease | null; loadNeeded: boolean }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${TERRAIN_LOCK})`);
    // A change that commits just before the mission ends must not bring the lease back after the end removed it.
    const [mission] = await tx.select({ status: missions.status }).from(missions).where(eq(missions.id, missionId));
    if (!mission || mission.status.startsWith('ended')) return { lease: null, loadNeeded: false };
    const current = await findLease(tx, missionId);
    if (current && bboxContains(boxOf(current), needed) && current.status === 'ready') {
      return { lease: current, loadNeeded: false };
    }
    const box = current ? unionBbox(boxOf(current), needed) : needed;
    const [lease] = await tx
      .insert(terrainLeases)
      .values({ missionId, ...box, status: 'pending' })
      .onConflictDoUpdate({
        target: terrainLeases.missionId,
        set: { ...box, status: 'pending', error: null, updatedAt: new Date() },
      })
      .returning();
    if (!lease) throw new Error('The terrain lease was not saved');
    return { lease, loadNeeded: true };
  });
}

/**
 * Sets the status of a load, but only while the lease still has the box that load was for: when the box grew in the
 * meantime a newer load is queued, and this one must not say `ready` (or `failed`) for the older, smaller area.
 */
export async function setLeaseStatus(
  db: Db,
  missionId: string,
  box: GeoBbox,
  outcome: { status: 'pending' | 'ready' | 'failed'; error?: string },
): Promise<void> {
  await db
    .update(terrainLeases)
    .set({ status: outcome.status, error: outcome.error ?? null, updatedAt: new Date() })
    .where(
      and(
        eq(terrainLeases.missionId, missionId),
        eq(terrainLeases.west, box.west),
        eq(terrainLeases.south, box.south),
        eq(terrainLeases.east, box.east),
        eq(terrainLeases.north, box.north),
      ),
    );
}

const LEASE_BOXES = sql`select ST_MakeEnvelope(west, south, east, north, 4326) as box from terrain_leases`;
const CHUNK = sql.raw(String(OSM_CHUNK_DEGREES));
/** The leases widened to whole OpenStreetMap blocks: a block is kept or deleted as a whole, so nothing is left half loaded. */
const LEASE_CHUNK_BOXES = sql`
  select ST_MakeEnvelope(floor(west / ${CHUNK}) * ${CHUNK}, floor(south / ${CHUNK}) * ${CHUNK},
    ceil(east / ${CHUNK}) * ${CHUNK}, ceil(north / ${CHUNK}) * ${CHUNK}, 4326) as box from terrain_leases`;

/**
 * Deletes the terrain that was loaded for missions and that no remaining lease covers: raster tiles, OpenStreetMap
 * features and the block records. Terrain loaded by the `terrain:import` commands (`on_demand` false) and the `preloaded` block records stay.
 */
export async function pruneTerrain(database: Db): Promise<void> {
  await database.transaction(async (db) => {
    await db.execute(sql`select pg_advisory_xact_lock(${TERRAIN_LOCK})`);
    await pruneLocked(db);
  });
}

async function pruneLocked(db: Tx): Promise<void> {
  await db.execute(sql`
    delete from terrain_tiles t where t.on_demand and not exists (
      select 1 from (${LEASE_BOXES}) l where ST_Intersects(l.box, ST_Envelope(t.rast::geometry)))`);
  for (const table of ['roads', 'trails', 'waterways', 'water', 'coastline', 'buildings', 'places']) {
    await db.execute(sql`
      delete from ${sql.raw(`terrain.${table}`)} f where f.on_demand and not exists (
        select 1 from (${LEASE_CHUNK_BOXES}) l where ST_Intersects(ST_Transform(l.box, 2039), f.geom))`);
  }
  await db.execute(sql`
    delete from terrain_osm_chunks c where not c.preloaded and not exists (
      select 1 from (${LEASE_CHUNK_BOXES}) l where ST_Intersects(l.box, ST_MakeEnvelope(
        split_part(c.key, '_', 1)::int * ${CHUNK} + 0.0001, split_part(c.key, '_', 2)::int * ${CHUNK} + 0.0001,
        (split_part(c.key, '_', 1)::int + 1) * ${CHUNK} - 0.0001, (split_part(c.key, '_', 2)::int + 1) * ${CHUNK} - 0.0001, 4326)))`);
}

/** The mission no longer needs terrain (it ended): its lease goes and what nobody else needs is deleted. */
export async function releaseMissionTerrain(database: Db, missionId: string): Promise<void> {
  await database.transaction(async (db) => {
    await db.execute(sql`select pg_advisory_xact_lock(${TERRAIN_LOCK})`);
    await db.delete(terrainLeases).where(eq(terrainLeases.missionId, missionId));
    await pruneLocked(db);
  });
}
