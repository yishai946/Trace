import { emptyMissionMapData } from '@trace/map';
import { describe, expect, it } from 'vitest';
import { polygonA } from '../../../mission/fixtures';
import { isPendingArea, withPendingAreas } from '.';

describe('withPendingAreas', () => {
  it('draws an area being saved as a free one, which a click does not open', () => {
    const data = withPendingAreas(emptyMissionMapData, [{ id: 'pending-1', geometry: polygonA.geometry }]);
    expect(data.polygons).toEqual([expect.objectContaining({ status: 'unassigned', name: 'נשמר…' })]);
    expect(isPendingArea('pending-1')).toBe(true);
    expect(isPendingArea(polygonA.id)).toBe(false);
    expect(withPendingAreas(emptyMissionMapData, [])).toBe(emptyMissionMapData);
  });
});
