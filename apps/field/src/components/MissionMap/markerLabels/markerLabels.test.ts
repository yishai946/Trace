import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { buildMapStyle, emptyMissionMapData, maptilerProvider } from '@trace/map';
import { describe, expect, it } from 'vitest';
import { withMarkerLabels } from '.';

const style = buildMapStyle({
  themeId: 'day',
  provider: maptilerProvider('test-key'),
  terrain: { hillshade: false, contours: false, terrain3d: false },
  data: emptyMissionMapData,
});

const labelled = withMarkerLabels(
  style,
  [
    { id: 'rally', icon: 'rally', position: [35, 31], text: 'כינוס' },
    { id: 'report-a', icon: 'report', position: [35, 31], text: '' },
  ],
  'day',
);

const layout = (id: string) => {
  const layer = labelled.layers.find((l) => l.id === id);
  return (layer && 'layout' in layer ? layer.layout : undefined) as Record<string, unknown> | undefined;
};

describe('withMarkerLabels', () => {
  it('is a valid map style', () => {
    expect(validateStyleMin(labelled)).toEqual([]);
  });

  it('keeps every label off every symbol: the symbols take their room before any label is placed', () => {
    const ids = labelled.layers.map((l) => l.id);
    // MapLibre places the labels of the last layer first.
    expect(ids.at(-1)).toBe('field-marker-obstacle');
    expect(layout('field-marker-obstacle')).toMatchObject({ 'text-allow-overlap': true });
    expect(labelled.sources['field-markers']).toMatchObject({
      data: { features: [{ properties: { label: 'כינוס' } }, { properties: { label: '' } }] },
    });
  });

  it('lets a name move to another side of its symbol when its own side is taken', () => {
    expect(layout('field-marker-label')?.['text-variable-anchor']).toEqual(['top', 'bottom', 'left', 'right']);
    // The sighting's name stays above its point where it can, so one at the rally point reads apart from it.
    expect(layout('field-sighting-label')?.['text-variable-anchor']).toEqual(['bottom', 'top', 'left', 'right']);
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
  });
});
