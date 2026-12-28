import { describe, expect, it } from 'vitest';
import { changedMissionSources, emptyMissionMapData, SOURCE, toMissionSources } from './index';
import { buildMapStyle, defaultProbabilityView, PROBABILITY_LAYER } from '../style';
import { maptilerProvider } from '../provider';

const ring = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 0],
] as [number, number][];
const probability = {
  cells: [{ ring, heat: 0.5, p: 0.01, weight: 1.2, estimate: true, q: 1, r: 2, patch: 0 }],
  containment: [
    { level: 0.5, rings: [ring] },
    { level: 0.75, rings: [] },
  ],
  patches: [{ id: 0, p: 0.3, areaSquareMeters: 2000, rings: [ring] }],
};
const data = { ...emptyMissionMapData, probability };

describe('probability sources', () => {
  it('draws each cell with what the layer and the tooltip read', () => {
    const [feature] = toMissionSources(data)[SOURCE.probability].features;
    expect(feature?.properties).toEqual({
      heat: 0.5,
      p: 0.01,
      weight: 1.2,
      estimate: true,
      q: 1,
      r: 2,
      patch: 0,
      patchP: 0.3,
      patchArea: 2000,
    });
  });

  it('outlines each area for the area check', () => {
    const { features } = toMissionSources(data)[SOURCE.probabilityPatches];
    expect(features.map((f) => f.properties)).toEqual([{ patch: 0 }]);
  });

  it('draws a line for each level that has an outline', () => {
    const { features } = toMissionSources(data)[SOURCE.probabilityContainment];
    expect(features.map((f) => f.properties)).toEqual([{ level: 0.5 }]);
  });

  it('is empty without a probability map, and is sent again only when it changes', () => {
    expect(toMissionSources(emptyMissionMapData)[SOURCE.probability].features).toEqual([]);
    expect(Object.keys(changedMissionSources(data, { ...data, units: [] }))).not.toContain(SOURCE.probability);
    expect(Object.keys(changedMissionSources(data, { ...data, probability: { ...probability } }))).toContain(
      SOURCE.probability,
    );
  });
});

describe('probability layers', () => {
  const style = (view = defaultProbabilityView) =>
    buildMapStyle({
      themeId: 'night',
      provider: maptilerProvider('test-key'),
      terrain: { hillshade: false, contours: false, terrain3d: false },
      probability: view,
    });
  const ids = () => style().layers.map((layer) => layer.id);

  it('puts the heat under the search areas and its lines over them', () => {
    const order = ids();
    expect(order.indexOf(PROBABILITY_LAYER.heat)).toBeLessThan(order.indexOf('mission-polygon-fill'));
    expect(order.indexOf(PROBABILITY_LAYER.containment)).toBeGreaterThan(order.indexOf('mission-polygon-line'));
    expect(order.indexOf(PROBABILITY_LAYER.label)).toBeLessThan(order.indexOf('mission-units'));
  });

  it('hides the heat and keeps the lines when only the heat is off', () => {
    const layers = style({ heat: false, containment: true, opacity: 0.5 }).layers;
    const visibility = (id: string) => layers.find((l) => l.id === id)?.layout?.visibility;
    expect(visibility(PROBABILITY_LAYER.heat)).toBe('none');
    expect(visibility(PROBABILITY_LAYER.containment)).toBe('visible');
    expect(visibility(PROBABILITY_LAYER.containmentCasing)).toBe('visible');
  });
});

describe('the proposed split draft', () => {
  it('draws each proposed area as a polygon, in order of priority', () => {
    const draft = toMissionSources({
      ...emptyMissionMapData,
      draftAreas: [
        { rings: [ring], priority: 1 },
        { rings: [ring], priority: 2 },
      ],
    })[SOURCE.draftArea];
    expect(draft.features.map((feature) => feature.properties?.['priority'])).toEqual([1, 2]);
  });
});

describe('changed draft and label sources', () => {
  it('sends a proposed split and its numbers when only the proposals change', () => {
    const next = { ...emptyMissionMapData, draftAreas: [{ priority: 1, rings: [ring] }] };
    const changed = Object.keys(changedMissionSources(emptyMissionMapData, next));
    expect(changed).toEqual([SOURCE.draftArea, SOURCE.draftAreaLabels]);
  });

  it('labels each shape from a point, never along the shape itself', () => {
    const style = buildMapStyle({
      themeId: 'night',
      provider: maptilerProvider('test-key'),
      terrain: { hillshade: false, contours: false, terrain3d: false },
    });
    const labelled = {
      'mission-draft-area-label': SOURCE.draftAreaLabels,
      [PROBABILITY_LAYER.label]: SOURCE.probabilityLabels,
      'mission-scan-route-label': SOURCE.scanRouteLabels,
    };
    for (const [id, source] of Object.entries(labelled)) {
      const layer = style.layers.find((l) => l.id === id);
      expect(layer).toMatchObject({ source });
      expect(layer?.layout).not.toHaveProperty('symbol-placement');
    }
  });
});

describe('the recommended area draft', () => {
  it('is one polygon when there is a draft, and nothing without', () => {
    const draft = toMissionSources({ ...emptyMissionMapData, draftArea: [ring] })[SOURCE.draftArea];
    expect(draft.features).toHaveLength(1);
    expect(toMissionSources(emptyMissionMapData)[SOURCE.draftArea].features).toEqual([]);
  });

  it('keeps the rings of a hole in the polygon', () => {
    const hole: [number, number][] = [ring[0] ?? [0, 0], ring[1] ?? [0, 0], ring[2] ?? [0, 0], ring[0] ?? [0, 0]];
    const draft = toMissionSources({ ...emptyMissionMapData, draftArea: [ring, hole] })[SOURCE.draftArea];
    const geometry = draft.features[0]?.geometry;
    expect(geometry?.type === 'Polygon' ? geometry.coordinates : []).toHaveLength(2);
  });
});
