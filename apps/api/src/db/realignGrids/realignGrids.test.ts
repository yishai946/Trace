import { hexCenter, hexOfPoint } from '@trace/geo';
import { Mission, MissionPolygon, PointGeometry } from '@trace/schemas';
import type { Polygon } from 'geojson';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addParticipant, createTestApp, injectAs, resetDb, signInCommander, signInSearcher } from '../../testing';
import { asGeoJson } from '../geometry';
import { polygonCells, polygons } from '../schema';
import { realignGrids } from '.';

const square = (west: number): Polygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [west, 31.78],
      [west + 0.0011, 31.78],
      [west + 0.0011, 31.7803],
      [west, 31.7803],
      [west, 31.78],
    ],
  ],
});

describe('realignGrids', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  it("moves a later area onto the first one's grid, keeps the old cells, and is harmless to repeat", async () => {
    await resetDb(ctx.db);
    const user = await signInCommander(ctx);
    const commander = injectAs(ctx, user);
    const mission = Mission.parse(
      (
        await commander({
          method: 'POST',
          url: '/api/missions',
          payload: {
            name: 'מסע',
            rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
            lkp: {
              position: { type: 'Point', coordinates: [35.137, 31.769] },
              observedAt: '2026-10-03T13:05:00+03:00',
            },
          },
        })
      ).json(),
    );
    const create = async (west: number) =>
      MissionPolygon.parse(
        (
          await commander({
            method: 'POST',
            url: `/api/missions/${mission.id}/polygons`,
            payload: { name: 'גזרה', geometry: square(west) },
          })
        ).json(),
      ).id;
    const first = await create(35.13);
    const second = await create(35.12995);
    const searcher = await signInSearcher(ctx);
    const participationId = await addParticipant(ctx.db, {
      missionId: mission.id,
      callsign: 1,
      searcherId: searcher.searcherId,
      polygonId: first,
    });
    const origins = { [first]: [35.13, 31.78], [second]: [35.12995, 31.77997] } as const;
    const at = new Date('2026-10-03T13:00:00Z');
    for (const id of [first, second]) {
      const origin = origins[id] ?? [0, 0];
      await ctx.db
        .execute(sql`update polygons set grid_origin = ST_SetSRID(ST_MakePoint(${origin[0]}, ${origin[1]}), 4326),
        coverage = 0 where id = ${id}`);
      await ctx.db
        .insert(polygonCells)
        .values([0, 1, 2, 3].map((q) => ({ polygonId: id, q, r: 0, participationId, firstAt: at, lastAt: at })));
    }

    expect(await realignGrids(ctx.db)).toBe(1);

    const [moved] = await ctx.db
      .select({ origin: asGeoJson(polygons.gridOrigin) })
      .from(polygons)
      .where(eq(polygons.id, second));
    expect(PointGeometry.parse(JSON.parse(moved?.origin ?? 'null')).coordinates).toEqual([35.13, 31.78]);
    const cells = await ctx.db.select().from(polygonCells).where(eq(polygonCells.polygonId, second));
    expect(cells).toHaveLength(4);
    for (const { q, r } of cells) {
      const center = hexCenter([35.13, 31.78], { q, r });
      expect(hexOfPoint([35.13, 31.78], center)).toEqual({ q, r });
    }
    const [{ count } = { count: 0 }] = await ctx.db.execute<{ count: number }>(
      sql`select count(*)::int as count from polygon_cells_realigned where polygon_id = ${second}`,
    );
    expect(count).toBe(4);
    expect(await realignGrids(ctx.db)).toBe(0);
  });
});
