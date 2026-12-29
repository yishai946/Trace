import { featureFilter, validateStyleMin, type SymbolLayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { themeIds, themes } from '@trace/design';
import { describe, expect, it } from 'vitest';
import { buildMapStyle } from '.';
import { colorfulPalette } from './colorfulPalette';
import { SOURCE } from '../data';
import { sampleData } from '../fixtures';
import { iconId, mapIcons } from '../icons';
import { maptilerProvider } from '../provider';

const provider = maptilerProvider('test-key');
const allTerrain = { hillshade: true, contours: true, terrain3d: true };

/** Every color string anywhere in the style, e.g. paint values and expression outputs. */
function colorsIn(value: unknown, found = new Set<string>()): Set<string> {
  if (typeof value === 'string' && /^(#|rgba?\()/.test(value)) found.add(value);
  else if (Array.isArray(value)) value.forEach((v) => colorsIn(v, found));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => colorsIn(v, found));
  return found;
}

describe.each(themeIds)('map style (%s)', (themeId) => {
  const style = buildMapStyle({
    themeId,
    provider,
    terrain: allTerrain,
    data: sampleData,
    contourTilesUrl: 'dem-contour://{z}/{x}/{y}',
  });

  it('is a valid MapLibre style', () => {
    expect(validateStyleMin(style)).toEqual([]);
  });

  it('uses only colors from the theme tokens', () => {
    const tokens = new Set(Object.values(themes[themeId].color));
    const layerColors = colorsIn(style.layers);
    expect(layerColors.size).toBeGreaterThan(5);
    for (const color of layerColors) expect(tokens, `${color} is not a ${themeId} token`).toContain(color);
  });

  it('references only icons that exist for the theme', () => {
    const icons = mapIcons(themeId);
    const used = JSON.stringify(style.layers).match(/trace-[a-z]+-(night|day)/g) ?? [];
    for (const id of used) expect(icons[id], id).toBeDefined();
    expect(Object.keys(icons)).toContain(iconId(themeId, 'lkp'));
  });

  it('dims past LKPs, highlights the current one and draws sightings between them', () => {
    const c = themes[themeId].color;
    const layer = (id: string) => style.layers.find((l) => l.id === id);
    const ids = style.layers.map((l) => l.id);
    expect(layer('mission-lkp-history')?.paint).toMatchObject({
      'circle-stroke-color': c.inkFaint,
      'circle-opacity': 0,
    });
    expect(layer('mission-lkp-history-label')?.paint).toMatchObject({ 'text-color': c.inkMuted });
    expect(layer('mission-lkp')?.paint).toMatchObject({ 'text-color': c.mapHalo, 'text-halo-color': c.ink });
    expect(layer('mission-sightings-suggest')).toBeDefined();
    const order = ['mission-lkp-history', 'mission-sightings-suggest', 'mission-sightings', 'mission-lkp'];
    expect(order.map((id) => ids.indexOf(id))).toEqual([...order.map((id) => ids.indexOf(id))].sort((a, b) => a - b));
    expect(order.every((id) => ids.includes(id))).toBe(true);
  });

  it('draws an unassigned polygon like an assigned one', () => {
    const line = style.layers.find((l) => l.id === 'mission-polygon-line');
    expect(line?.paint).not.toHaveProperty('line-dasharray');
  });

  it('writes the polygon area in the muted ink above its name and coverage, in the same label', () => {
    const c = themes[themeId].color;
    const label = style.layers.find((l) => l.id === 'mission-polygon-label') as SymbolLayerSpecification | undefined;
    const text = (name: string) => [
      'format',
      ['get', 'area'],
      { 'text-color': c.inkMuted },
      '\n',
      {},
      ['get', name],
      {},
    ];
    // From farther away only an automatic name's number is written.
    expect(label?.layout?.['text-field']).toEqual(['step', ['zoom'], text('shortLabel'), 14, text('label')]);
    expect(style.layers.some((l) => l.id === 'mission-polygon-area')).toBe(false);
  });

  it('keeps a past last-seen label on one line, so its date is not split', () => {
    const label = style.layers.find((l) => l.id === 'mission-lkp-history-label') as
      SymbolLayerSpecification | undefined;
    expect(label?.layout?.['text-max-width']).toBeGreaterThanOrEqual(30);
  });

  it('colors polygons by status: active accent, completed success, unassigned warning, all solid and filled', () => {
    const c = themes[themeId].color;
    const layer = (id: string) => style.layers.find((l) => l.id === id);
    expect(layer('mission-polygon-line')?.paint).toMatchObject({
      'line-color': ['match', ['get', 'status'], 'active', c.accent, 'completed', c.success, c.warning],
    });
    expect(layer('mission-polygon-fill')?.paint).toMatchObject({
      // By status, unless one polygon is the viewer's own (Field): that one keeps its status color and stands out,
      // and the ones they are not assigned to get a neutral background of their own.
      'fill-color': [
        'match',
        ['get', 'emphasis'],
        'other',
        c.inkMuted,
        ['match', ['get', 'status'], 'active', c.accent, 'completed', c.success, c.warning],
      ],
      'fill-opacity': [
        'match',
        ['get', 'emphasis'],
        'mine',
        0.28,
        'other',
        0.2,
        ['match', ['get', 'status'], 'completed', 0.12, 0.18],
      ],
    });
    expect(layer('mission-coverage')?.paint).toMatchObject({
      'fill-color': [
        'interpolate',
        ['linear'],
        ['get', 'visitors'],
        1,
        ['match', ['get', 'status'], 'completed', c.success, c.accent],
        4,
        c.danger,
      ],
    });
    expect(layer('mission-grid')).toMatchObject({ type: 'line', minzoom: 18 });
    // Zoomed out, merged coarse cells; zoomed in, the cells one by one (never both at once).
    expect(layer('mission-coverage-coarse')).toMatchObject({ type: 'fill', maxzoom: 16 });
    expect(layer('mission-coverage')).toMatchObject({ type: 'fill', minzoom: 16 });
  });

  it('lets a polygon name move to a free side instead of hiding, keeping the side the data asks for', () => {
    const layout = (id: string) => style.layers.find((l) => l.id === id)?.layout;
    expect(layout('mission-polygon-label')).toMatchObject({
      'text-variable-anchor': ['center', 'bottom', 'top', 'left', 'right'],
      'text-radial-offset': 2,
    });
    expect(layout('mission-polygon-label-down')).toMatchObject({
      'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
      'text-radial-offset': 3.5,
    });
    expect(layout('mission-polygon-label-up')).toMatchObject({
      'text-variable-anchor': ['bottom', 'top', 'left', 'right'],
      'text-radial-offset': 3.5,
    });
    expect(layout('mission-polygon-label')).not.toHaveProperty('text-offset');
  });

  it('hides a crowded name of a polygon too small on screen to hold it moved, until zoomed in', () => {
    const drawn = (zoom: number, labelShift: string, nameRoomZoom?: number) =>
      style.layers
        .filter((l): l is SymbolLayerSpecification => l.id.startsWith('mission-polygon-label'))
        .filter((l) =>
          featureFilter(l.filter, `layers.${l.id}.filter`).filter(
            { zoom },
            { type: 'Point', properties: { labelShift, nameRoomZoom } },
          ),
        )
        .map((l) => l.id);
    expect(drawn(13, 'none', 14)).toEqual(['mission-polygon-label-tight']);
    // Something covers its middle, and the searcher's own dot takes no part in label collision: no name at all.
    expect(drawn(13, 'down', 14)).toEqual([]);
    expect(drawn(14, 'down', 14)).toEqual(['mission-polygon-label-down']);
    // Command asks for no hiding: its names move aside at every zoom.
    expect(drawn(5, 'none')).toEqual(['mission-polygon-label']);
    const tight = style.layers.find((l) => l.id === 'mission-polygon-label-tight') as SymbolLayerSpecification;
    expect(tight.layout?.['text-variable-anchor']).toEqual(['center']);
    // Placed after the names with room, so it is the one that gives way to them.
    expect(style.layers.findIndex((l) => l.id === tight.id)).toBeLessThan(
      style.layers.findIndex((l) => l.id === 'mission-polygon-label'),
    );
  });

  it('keeps polygon names off the searcher dots and the SOS ring, which circles alone would not', () => {
    const obstacles = style.layers.slice(-2) as SymbolLayerSpecification[];
    expect(obstacles.map((l) => [l.id, l.source, l.layout?.['text-size']])).toEqual([
      ['mission-units-obstacle', SOURCE.units, 14],
      ['mission-sos-obstacle', SOURCE.sos, 36],
    ]);
    for (const layer of obstacles) {
      // Unseen, always placed, and placed before every label under it, so those move away.
      expect(layer.paint).toEqual({ 'text-opacity': 0 });
      expect(layer.layout).toMatchObject({ 'text-allow-overlap': true });
    }
  });

  it('draws reports with the located, hazard or plain symbol and a flag for a located one', () => {
    const c = themes[themeId].color;
    const layer = style.layers.find((l) => l.id === 'mission-reports') as SymbolLayerSpecification | undefined;
    expect(layer?.type).toBe('symbol');
    const layout = layer?.layout;
    expect(layout?.['icon-image']).toEqual([
      'case',
      ['get', 'located'],
      iconId(themeId, 'located'),
      ['get', 'hazard'],
      iconId(themeId, 'hazard'),
      iconId(themeId, 'report'),
    ]);
    expect(layout?.['text-field']).toEqual(['get', 'label']);
    expect(layer?.paint).toMatchObject({
      'text-color': c.mapHalo,
      'text-halo-color': c.ink,
    });
  });

  it('draws an SOS in the danger color with a ring and its label', () => {
    const c = themes[themeId].color;
    const ids = style.layers.map((l) => l.id);
    expect(ids).toEqual(
      expect.arrayContaining(['mission-sos-track', 'mission-sos-ring', 'mission-sos', 'mission-sos-label']),
    );
    expect(style.layers.find((l) => l.id === 'mission-sos')?.paint).toMatchObject({ 'circle-color': c.danger });
    expect(style.layers.find((l) => l.id === 'mission-sos-label')?.paint).toMatchObject({ 'text-color': c.onDanger });
    expect(ids.indexOf('mission-sos')).toBeGreaterThan(ids.indexOf('mission-units'));
    // The route of an SOS goes under the units, so their dots stay readable.
    expect(ids.indexOf('mission-sos-track')).toBeLessThan(ids.indexOf('mission-units'));
    expect(ids.indexOf('mission-sos-track-casing')).toBeLessThan(ids.indexOf('mission-sos-track'));
  });

  it('keeps point labels on their own side so they do not overlap at one position', () => {
    const layout = (id: string) => (style.layers.find((l) => l.id === id) as SymbolLayerSpecification).layout;
    // Reports and an SOS can share a position: the report flag sits above, the SOS label below.
    expect(layout('mission-reports')?.['text-anchor']).toBe('bottom');
    expect(layout('mission-sos-label')?.['text-anchor']).toBe('top');
    // The LKP and the unit callsigns read to the left of their symbol; a sighting at the same point reads to the right.
    expect(layout('mission-lkp')?.['text-anchor']).toBe('right');
    expect(layout('mission-sightings')?.['text-anchor']).toBe('left');
  });

  it('can leave the last-seen text to the web map, which draws it inside the screen', () => {
    const without = buildMapStyle({ themeId, provider, terrain: allTerrain, data: sampleData, lkpLabel: false });
    const lkp = without.layers.find((l) => l.id === 'mission-lkp') as SymbolLayerSpecification;
    expect(lkp.layout?.['icon-image']).toBeDefined();
    expect(lkp.layout?.['text-field']).toBeUndefined();
  });

  it('includes terrain, contours and every mission overlay', () => {
    expect(style.terrain).toBeDefined();
    const sources = Object.keys(style.sources);
    for (const id of Object.values(SOURCE)) expect(sources).toContain(id);
    const ids = style.layers.map((l) => l.id);
    expect(ids).toEqual(expect.arrayContaining(['hillshade', 'contour-lines', 'mission-units', 'mission-lkp']));
  });
});

describe('map style options', () => {
  it('drops hillshade, contours and 3D when turned off', () => {
    const style = buildMapStyle({
      themeId: 'day',
      provider,
      terrain: { hillshade: false, contours: false, terrain3d: false },
    });
    const ids = style.layers.map((l) => l.id);
    expect(ids).not.toContain('hillshade');
    expect(ids).not.toContain('contour-lines');
    expect(style.terrain).toBeUndefined();
  });

  it('skips contours when no contour tile source is available (e.g. React Native)', () => {
    const style = buildMapStyle({ themeId: 'day', provider, terrain: allTerrain });
    expect(style.layers.map((l) => l.id)).not.toContain('contour-lines');
  });
});

const views = [
  { base: 'map', color: 'bw' },
  { base: 'map', color: 'color' },
  { base: 'satellite', color: 'bw' },
] as const;

describe.each(themeIds.flatMap((themeId) => views.map((view) => ({ themeId, view }))))(
  'map view $view.base/$view.color ($themeId)',
  ({ themeId, view }) => {
    const style = buildMapStyle({ themeId, provider, terrain: allTerrain, data: sampleData, view });
    const ids = style.layers.map((l) => l.id);

    it('is valid and uses only theme colors', () => {
      expect(validateStyleMin(style)).toEqual([]);
      // The colored map has its own Google-style palette; every other color is a token.
      const tokens = new Set([
        ...Object.values(themes[themeId].color),
        ...(view.color === 'color' ? Object.values(colorfulPalette[themeId]) : []),
      ]);
      for (const color of colorsIn(style.layers)) expect(tokens).toContain(color);
    });

    it('keeps the mission overlays and the labels in every view', () => {
      expect(ids).toContain('mission-polygon-fill');
      expect(ids).toContain('mission-lkp');
      expect(ids).toContain('road-major');
    });

    it('draws imagery only for the satellite base, under the roads and the mission', () => {
      const satellite = ids.indexOf('satellite');
      if (view.base !== 'satellite') {
        expect(satellite).toBe(-1);
        expect(style.sources['trace-satellite']).toBeUndefined();
        expect(ids).toContain('landcover-wood');
        return;
      }
      expect(satellite).toBeGreaterThan(ids.indexOf('background'));
      expect(satellite).toBeLessThan(ids.indexOf('road-major'));
      expect(satellite).toBeLessThan(ids.indexOf('mission-polygon-fill'));
      expect(ids).not.toContain('landcover-wood');
      expect(ids).not.toContain('hillshade');
      expect(style.sources['trace-satellite']).toMatchObject({ type: 'raster', maxzoom: provider.satelliteMaxZoom });
    });

    it('colors woods and water only in the colored map', () => {
      if (view.base === 'satellite') return;
      const wood = style.layers.find((l) => l.type === 'fill' && l.id === 'landcover-wood');
      const color = wood?.type === 'fill' ? wood.paint?.['fill-color'] : undefined;
      expect(color).toBe(view.color === 'color' ? colorfulPalette[themeId].wood : themes[themeId].color.inkFaint);
    });
  },
);

describe('map view default', () => {
  it('is the black and white map', () => {
    const withView = buildMapStyle({
      themeId: 'day',
      provider,
      terrain: allTerrain,
      view: { base: 'map', color: 'bw' },
    });
    const without = buildMapStyle({ themeId: 'day', provider, terrain: allTerrain });
    expect(without).toEqual(withView);
  });
});

describe.each(themeIds)('colored map style (%s)', (themeId) => {
  const build = (color: 'bw' | 'color') =>
    buildMapStyle({ themeId, provider, terrain: allTerrain, view: { base: 'map', color } });
  const paint = (color: 'bw' | 'color', id: string) => build(color).layers.find((l) => l.id === id)?.paint;

  it('paints woods and water with their own opaque colors, unlike the black and white map', () => {
    expect(paint('color', 'water')).not.toEqual(paint('bw', 'water'));
    expect(paint('color', 'landcover-wood')).not.toHaveProperty('fill-opacity');
    expect(paint('bw', 'landcover-wood')).toHaveProperty('fill-opacity');
  });

  it('is a valid MapLibre style', () => {
    expect(validateStyleMin(build('color'))).toEqual([]);
  });
});

describe('satellite map style', () => {
  it('keeps the imagery visible: buildings stay translucent even when the colored map is chosen', () => {
    const style = buildMapStyle({
      themeId: 'night',
      provider,
      terrain: allTerrain,
      view: { base: 'satellite', color: 'color' },
    });
    expect(style.layers.find((l) => l.id === 'building')?.paint).toMatchObject({ 'fill-opacity': 0.25 });
  });
});

describe('scan route layers (#606)', () => {
  const layers = buildMapStyle({ themeId: 'night', provider, terrain: allTerrain }).layers;
  const filterOf = (id: string) => {
    const layer = layers.find((l) => l.id === id);
    return layer && 'filter' in layer ? layer.filter : undefined;
  };

  it('draws the walked part on its own layer, muted, and keeps it off the route and draft layers', () => {
    expect(filterOf('mission-scan-route-walked')).toEqual(['all', ['get', 'walked'], ['!', ['get', 'draft']]]);
    expect(filterOf('mission-scan-route-walked-draft')).toEqual(['all', ['get', 'walked'], ['get', 'draft']]);
    const walkedDraft = layers.find((l) => l.id === 'mission-scan-route-walked-draft');
    expect(walkedDraft && 'paint' in walkedDraft ? walkedDraft.paint : null).toMatchObject({
      'line-dasharray': [2, 1.5],
    });
    for (const id of ['mission-scan-route', 'mission-scan-route-draft']) {
      expect(filterOf(id)).toEqual(expect.arrayContaining([['!', ['get', 'walked']]]));
    }
    const walked = layers.find((l) => l.id === 'mission-scan-route-walked');
    expect(walked && 'paint' in walked ? walked.paint : null).toMatchObject({
      'line-color': themes.night.color.inkMuted,
    });
  });
});
