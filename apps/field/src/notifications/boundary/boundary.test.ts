import type { MissionPolygon } from '@trace/schemas';
import { beforeEach, describe, expect, it } from 'vitest';
import { followBoundaryAfterJoin, followOwnBoundary, forgetOtherBoundary } from '.';
import { useNotificationCenter } from '../center';

const polygon = (x: number, id = 'a'): MissionPolygon => ({
  id,
  missionId: 'm',
  name: 'A',
  status: 'active',
  coverage: null,
  activeSearchers: 1,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, 31.7],
        [x + 0.01, 31.7],
        [x + 0.01, 31.71],
        [x, 31.7],
      ],
    ],
  },
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
});
const NOW = '2026-11-06T11:00:00.000Z';
const items = () => useNotificationCenter.getState().items;

beforeEach(() => useNotificationCenter.setState(useNotificationCenter.getInitialState()));

describe('the boundary of the own polygon', () => {
  it('announces a change of the same polygon once, and not one a live event already announced', () => {
    followOwnBoundary(polygon(35), NOW);
    expect(items()).toEqual([]);
    followOwnBoundary(polygon(36), NOW);
    followOwnBoundary(polygon(36), NOW);
    followOwnBoundary(polygon(37), NOW, true);
    expect(items()).toHaveLength(1);
    expect(items()[0]).toMatchObject({ kind: 'boundary', id: `boundary-a@${NOW}` });
  });

  it('forgets it when the searcher leaves the polygon, so coming back to a redrawn one is not a second news', () => {
    followOwnBoundary(polygon(35), NOW);
    forgetOtherBoundary('a');
    expect(useNotificationCenter.getState().boundary?.polygonId).toBe('a');
    forgetOtherBoundary(null);
    followOwnBoundary(polygon(36), NOW);
    expect(items()).toEqual([]);
  });

  it('forgets it after a join that finds the searcher unassigned or in a polygon that is not there', () => {
    followOwnBoundary(polygon(35), NOW);
    followBoundaryAfterJoin([], { status: 'available', polygonId: null }, NOW);
    expect(useNotificationCenter.getState().boundary).toBeNull();
    followOwnBoundary(polygon(35), NOW);
    followBoundaryAfterJoin([], { status: 'assigned', polygonId: 'b' }, NOW);
    expect(useNotificationCenter.getState().boundary).toBeNull();
  });
});
