import type { SearchedArea } from '@trace/geo';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Tx } from '../../db';
import { polygonCoverage } from '../../db/schema';

const Position = z.tuple([z.number(), z.number()]);
const Ring = z.array(Position);

/** The searched ground as it is stored: a GeoJSON Feature, a Polygon or a MultiPolygon. */
export const StoredArea = z.object({
  type: z.literal('Feature'),
  properties: z.record(z.string(), z.unknown()).nullable(),
  geometry: z.union([
    z.object({ type: z.literal('Polygon'), coordinates: z.array(Ring) }),
    z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(z.array(Ring)) }),
  ]),
});

const StoredPoint = z.object({
  position: Position,
  recordedAt: z.number(),
  accuracy: z.number().nullable(),
  context: z.enum(['search', 'safety']),
});

/** Where one assignment's route was last counted: the last point, and the highest point id seen in it. */
const Cursor = z.object({ point: StoredPoint, maxId: z.number() });
export type Cursor = z.output<typeof Cursor>;

const StoredState = z.object({
  area: StoredArea.nullable(),
  cursors: z.record(z.string(), Cursor),
  searched: z.boolean(),
  cellsCounted: z.boolean(),
});

/** What a polygon's Coverage has counted so far (see `polygonCoverage`). */
export interface CoverageState {
  area: SearchedArea | null;
  /** By assignment id. */
  cursors: Record<string, Cursor>;
  /** Whether a Searching point exists, even one that counts for nothing (the Coverage is then 0, not null). */
  searched: boolean;
  /** Whether the hex cells were counted with this state; a state from before them is counted again from the points. */
  cellsCounted: boolean;
}

export const EMPTY_STATE: CoverageState = { area: null, cursors: {}, searched: false, cellsCounted: true };

/** The stored state, or null when there is none or it cannot be read (then the Coverage is counted again). */
export async function loadCoverageState(tx: Tx, polygonId: string): Promise<CoverageState | null> {
  const [row] = await tx
    .select({
      area: polygonCoverage.area,
      cursors: polygonCoverage.cursors,
      searched: polygonCoverage.searched,
      cellsCounted: polygonCoverage.cellsCounted,
    })
    .from(polygonCoverage)
    .where(eq(polygonCoverage.polygonId, polygonId));
  if (!row) return null;
  const parsed = StoredState.safeParse(row);
  return parsed.success ? parsed.data : null;
}

export async function saveCoverageState(tx: Tx, polygonId: string, state: CoverageState): Promise<void> {
  const values = {
    area: state.area,
    cursors: state.cursors,
    searched: state.searched,
    cellsCounted: true,
    updatedAt: new Date(),
  };
  await tx
    .insert(polygonCoverage)
    .values({ polygonId, ...values })
    .onConflictDoUpdate({ target: polygonCoverage.polygonId, set: values });
}
