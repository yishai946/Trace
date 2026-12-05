import type { AssignmentRecord, CoverageArea, TrackPoint } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { coverageOverlay, trackOverlay } from '.';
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
    expect(trackOverlay({ ...base, points: new Map() })).toEqual({ tracks: [] });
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
});

describe('coverageOverlay', () => {
  const geometry: CoverageArea['geometry'] = polygonA.geometry;

  it("draws the server's searched ground in the status color of its polygon", () => {
    const coverage = coverageOverlay([polygonA, polygonB], [{ polygonId: polygonA.id, geometry }]);
    expect(coverage).toEqual([{ polygonId: polygonA.id, status: polygonA.status, geometry }]);
  });

  it('skips ground of a polygon that is no longer on the map', () => {
    expect(coverageOverlay([polygonB], [{ polygonId: polygonA.id, geometry }])).toEqual([]);
  });

  it('is empty without any searched ground', () => {
    expect(coverageOverlay([polygonA], [])).toEqual([]);
  });
});
