import { describe, expect, it } from 'vitest';
import { consolePath, parseConsolePath } from '.';

describe('console route', () => {
  it('reads back every address it writes', () => {
    for (const view of ['map', 'polygons', 'details', 'more'] as const) {
      expect(parseConsolePath(consolePath({ missionId: 'm1', view }))).toEqual({ missionId: 'm1', view });
    }
    expect(consolePath({ missionId: 'm1', view: 'map' })).toBe('/missions/m1');
    expect(consolePath({ missionId: null, view: 'map' })).toBe('/');
  });

  it('shows the list for another path, and the map for a view it does not know', () => {
    expect(parseConsolePath('/stats')).toEqual({ missionId: null, view: 'map' });
    expect(parseConsolePath('/missions/m1/nothing')).toEqual({ missionId: 'm1', view: 'map' });
    expect(parseConsolePath('/missions/%E0%A4%A').view).toBe('map');
  });
});
