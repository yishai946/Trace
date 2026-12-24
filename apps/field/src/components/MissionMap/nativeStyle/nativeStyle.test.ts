import { buildMapStyle, emptyMissionMapData, maptilerProvider } from '@trace/map';
import { describe, expect, it } from 'vitest';
import { withoutMarkerLayers } from '.';

const style = buildMapStyle({
  themeId: 'day',
  provider: maptilerProvider('test-key'),
  terrain: { hillshade: false, contours: false, terrain3d: false },
  data: emptyMissionMapData,
});

describe('withoutMarkerLayers', () => {
  it('drops the layers whose symbols Field draws as markers, so their labels are not drawn twice', () => {
    const ids = withoutMarkerLayers(style).layers.map((layer) => layer.id);
    for (const id of [
      'mission-reports',
      'mission-sightings',
      'mission-sightings-suggest',
      'mission-rally',
      'mission-lkp',
    ]) {
      expect(style.layers.map((layer) => layer.id)).toContain(id);
      expect(ids).not.toContain(id);
    }
  });

  it('keeps the polygons and the labels the style draws itself', () => {
    const ids = withoutMarkerLayers(style).layers.map((layer) => layer.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'mission-polygon-fill',
        'mission-polygon-label',
        'mission-lkp-history-label',
        // The searcher's own scan route and its callsign (#688).
        'mission-scan-route-casing',
        'mission-scan-route',
        'mission-scan-route-draft',
        'mission-scan-route-label',
        'mission-scan-route-walked',
        'mission-scan-route-walked-draft',
      ]),
    );
  });
});
