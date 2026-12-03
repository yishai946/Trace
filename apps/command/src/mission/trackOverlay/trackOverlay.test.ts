import type { AssignmentRecord, TrackPoint } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { trackOverlay } from '.';
import { participants, polygonA, polygonB } from '../fixtures';

const [dana] = participants;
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

/** An assignment of Dana to a polygon from `fromS` seconds after START, until `toS` (null: still assigned). */
const assign = (polygonId: string, fromS: number, toS: number | null): AssignmentRecord => ({
  id: crypto.randomUUID(),
  participantId: dana!.id,
  callsign: 1,
  name: 'דנה',
  polygonId,
  polygonName: 'פוליגון',
  assignedAt: new Date(START + fromS * 1000).toISOString(),
  endedAt: toS === null ? null : new Date(START + toS * 1000).toISOString(),
});

describe('trackOverlay', () => {
  const base = { polygons: [polygonA, polygonB], assignments: [assign(polygonA.id, 0, null)] };

  it('is empty before any route arrives', () => {
    expect(trackOverlay({ ...base, points: new Map() })).toEqual({ tracks: [], coverage: [] });
  });

  it("draws a searcher's route in the status of their polygon", () => {
    const { tracks } = trackOverlay({ ...base, points: new Map([[dana!.id, walk(5)]]) });
    expect(tracks).toHaveLength(1);
    expect(tracks[0]).toMatchObject({ unitId: dana!.id, status: 'active' });
    expect(tracks[0]?.positions).toHaveLength(5);
  });

  it('skips a searcher without an assignment', () => {
    const { tracks } = trackOverlay({ ...base, assignments: [], points: new Map([[dana!.id, walk(5)]]) });
    expect(tracks).toEqual([]);
  });

  it('counts only the points recorded during the assignment, not the time spent in another polygon', () => {
    // Points at 0..35 s; Dana was in B until 20 s, then moved to A.
    const assignments = [assign(polygonB.id, 0, 20), assign(polygonA.id, 20, null)];
    const { tracks } = trackOverlay({ ...base, assignments, points: new Map([[dana!.id, walk(8)]]) });
    const inA = tracks.filter((t) => t.status === 'active');
    expect(tracks).toHaveLength(2);
    expect(inA).toHaveLength(1);
    expect(inA[0]?.positions).toHaveLength(4);
  });

  it('gives no ground to a polygon the searcher left before walking', () => {
    const assignments = [assign(polygonA.id, 0, 1), assign(polygonB.id, 1, null)];
    const { coverage } = trackOverlay({ ...base, assignments, points: new Map([[dana!.id, walk(8)]]) });
    expect(coverage.map((c) => c.polygonId)).not.toContain(polygonA.id);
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
