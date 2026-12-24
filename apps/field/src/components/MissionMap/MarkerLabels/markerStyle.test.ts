import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { spacing, typography } from '@trace/design';
import { buildMapStyle, emptyMissionMapData, mapIcons, maptilerProvider } from '@trace/map';
import { describe, expect, it } from 'vitest';
import { MARKER_SOURCE, markerFeatures, markerLayers, withFreePolygonLabels } from './markerStyle';

const provider = maptilerProvider('test-key');
const style = withFreePolygonLabels(
  buildMapStyle({
    themeId: 'day',
    provider,
    terrain: { hillshade: false, contours: false, terrain3d: false },
    data: emptyMissionMapData,
  }),
);
const layers = markerLayers('day', provider.fonts.bold);
const features = markerFeatures(
  [
    { id: 'rally', icon: 'rally', position: [35, 31], text: 'כינוס' },
    { id: 'report-a', icon: 'report', position: [35, 31], text: '' },
  ],
  'day',
);

const layout = (id: string) => {
  const layer = [...style.layers, ...layers].find((l) => l.id === id);
  return layer?.type === 'symbol' ? layer.layout : undefined;
};

describe('the marker labels style', () => {
  it('is a valid map style', () => {
    const whole = {
      ...style,
      sources: { ...style.sources, [MARKER_SOURCE]: { type: 'geojson' as const, data: features } },
      layers: [...style.layers, ...layers],
    };
    expect(validateStyleMin(whole)).toEqual([]);
  });

  it('keeps every label off every symbol: the symbols take their room before any label is placed', () => {
    // MapLibre places the labels of the last layer first.
    expect(layers.at(-1)?.id).toBe('field-marker-obstacle');
    expect(layout('field-marker-obstacle')).toMatchObject({ 'text-allow-overlap': true });
  });

  it('starts each name clear of its own symbol, above or below it too', () => {
    const size = mapIcons('day')['trace-rally-day']?.size ?? 0;
    const offset: unknown = features.features[0]?.properties?.offset;
    // MapLibre takes 7/24 em off a radial offset for a name above or below.
    expect((Number(offset) - 7 / 24) * typography.mapLabel.fontSize).toBeCloseTo(size / 2 + spacing.space1);
  });

  it('lets a name move to another side of its symbol when its own side is taken', () => {
    expect(layout('field-marker-label')?.['text-variable-anchor']).toEqual([
      'top',
      'bottom',
      'left',
      'right',
      'top-left',
      'top-right',
      'bottom-left',
      'bottom-right',
    ]);
    expect(layout('field-sighting-label')?.['text-variable-anchor']).toEqual([
      'bottom',
      'top',
      'left',
      'right',
      'top-left',
      'top-right',
      'bottom-left',
      'bottom-right',
    ]);
  });

  it('lets a polygon name move too, keeping the side its own polygon was shifted to', () => {
    expect(layout('mission-polygon-label')?.['text-variable-anchor']).toEqual([
      'center',
      'bottom',
      'top',
      'left',
      'right',
    ]);
    expect(layout('mission-polygon-label-down')?.['text-variable-anchor']).toEqual(['top', 'left', 'right', 'bottom']);
    expect(layout('mission-polygon-label-up')?.['text-variable-anchor']).toEqual(['bottom', 'left', 'right', 'top']);
    expect(layout('mission-polygon-label')).not.toHaveProperty('text-offset');
    // Far enough to clear the rally flag and the name under it.
    expect(layout('mission-polygon-label-down')?.['text-radial-offset']).toBeGreaterThanOrEqual(3.5);
    expect(layout('mission-polygon-label-up')?.['text-radial-offset']).toBeGreaterThanOrEqual(3.5);
  });
});
