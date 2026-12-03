import type { TrackPoint } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { trackOverlay } from '.';
import { participants, polygonA, polygonB } from '../fixtures';

const [dana, michal] = participants;
const START = Date.UTC(2026, 9, 3, 12, 0, 0);

/** A searcher walking east inside polygon A, a fix every 5 seconds, about 8 meters apart. */
function walk(count: number): TrackPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    position: [35.123 + i * 0.0001, 31.775],
    recordedAt: new Date(START + i * 5000).toISOString(),
    accuracy: 5,
    context: 'search' as const,
  }));
}

describe('trackOverlay', () => {
  const base = { polygons: [polygonA, polygonB], participants: [dana!, michal!] };

  it('is empty before any route arrives', () => {
    expect(trackOverlay({ ...base, points: new Map() })).toEqual({ tracks: [], coverage: [] });
  });

  it("draws a searcher's route in the status of their polygon", () => {
    const { tracks } = trackOverlay({ ...base, points: new Map([[dana!.id, walk(5)]]) });
    expect(tracks).toHaveLength(1);
    expect(tracks[0]).toMatchObject({ unitId: dana!.id, status: 'active' });
    expect(tracks[0]?.positions).toHaveLength(5);
  });

  it('skips a searcher without a polygon or without a route', () => {
    const { tracks } = trackOverlay({ ...base, points: new Map([[michal!.id, walk(5)]]) });
    expect(tracks).toEqual([]);
  });

  it('shows the searched ground of the polygon the route belongs to', () => {
    const { coverage } = trackOverlay({ ...base, points: new Map([[dana!.id, walk(8)]]) });
    expect(coverage).toHaveLength(1);
    expect(coverage[0]).toMatchObject({ polygonId: polygonA.id, status: 'active' });
  });

  it('shows no ground for a route that is too short to count', () => {
    expect(trackOverlay({ ...base, points: new Map([[dana!.id, walk(1)]]) }).coverage).toEqual([]);
  });
});
