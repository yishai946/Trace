import { describe, expect, it } from 'vitest';
import { osmFeaturesOf, type OsmElement } from './terrain.osm';

const at = (lon: number, lat: number) => ({ lon, lat });
const square = [at(35, 31), at(35.01, 31), at(35.01, 31.01), at(35, 31.01), at(35, 31)];

describe('osmFeaturesOf', () => {
  it('sorts ways like the osm2pgsql style: road, trail, waterway, coastline', () => {
    const line = [at(35, 31), at(35.01, 31.01)];
    const elements: OsmElement[] = [
      { type: 'way', id: 1, tags: { highway: 'secondary', name: 'כביש 4' }, geometry: line },
      { type: 'way', id: 2, tags: { highway: 'track' }, geometry: line },
      { type: 'way', id: 3, tags: { waterway: 'wadi' }, geometry: line },
      { type: 'way', id: 4, tags: { natural: 'coastline' }, geometry: line },
      { type: 'way', id: 5, tags: { highway: 'proposed' }, geometry: line },
      { type: 'way', id: 6, tags: { waterway: 'dam' }, geometry: line },
    ];
    expect(osmFeaturesOf(elements).map((f) => [f.osmId, f.feature, f.kind])).toEqual([
      [1, 'road', 'secondary'],
      [2, 'trail', 'track'],
      [3, 'waterway', 'wadi'],
      [4, 'coastline', null],
    ]);
    expect(osmFeaturesOf(elements)[0]).toMatchObject({ name: 'כביש 4', wkt: 'LINESTRING(35 31, 35.01 31.01)' });
  });

  it('makes areas of closed ways: water, reservoirs and buildings; an open way is no area', () => {
    const elements: OsmElement[] = [
      { type: 'way', id: 10, tags: { natural: 'water' }, geometry: square },
      { type: 'way', id: 11, tags: { landuse: 'reservoir' }, geometry: square },
      { type: 'way', id: 12, tags: { building: 'yes' }, geometry: square },
      { type: 'way', id: 13, tags: { building: 'no' }, geometry: square },
      { type: 'way', id: 14, tags: { natural: 'water' }, geometry: square.slice(0, 3) },
    ];
    const found = osmFeaturesOf(elements);
    expect(found.map((f) => [f.osmId, f.feature, f.kind, f.area])).toEqual([
      [10, 'water', 'water', true],
      [11, 'water', 'reservoir', true],
      [12, 'building', 'yes', true],
    ]);
  });

  it('collects the outlines of a multipolygon relation under the negated id, and skips other relations', () => {
    const elements: OsmElement[] = [
      {
        type: 'relation',
        id: 500,
        tags: { type: 'multipolygon', natural: 'water', name: 'כנרת' },
        members: [
          { type: 'way', role: 'outer', geometry: square.slice(0, 3) },
          { type: 'way', role: 'outer', geometry: [square[2] ?? at(0, 0), ...square.slice(3)] },
          { type: 'node' },
        ],
      },
      { type: 'relation', id: 501, tags: { type: 'route', natural: 'water' }, members: [] },
    ];
    const [lake, ...rest] = osmFeaturesOf(elements);
    expect(rest).toEqual([]);
    expect(lake).toMatchObject({ osmId: -500, feature: 'water', name: 'כנרת', area: true });
    expect(lake?.wkt.startsWith('MULTILINESTRING((')).toBe(true);
  });
});

describe('the names that search areas are named after', () => {
  const points = [
    { lat: 31.6, lon: 34.5 },
    { lat: 31.7, lon: 34.6 },
  ];

  it('takes a settlement node with a name, in Hebrew when the map has it', () => {
    const found = osmFeaturesOf([
      { type: 'node', id: 1, lat: 31.6, lon: 34.5, tags: { place: 'village', name: 'Sulam', 'name:he': 'סולם' } },
      { type: 'node', id: 2, lat: 31.6, lon: 34.5, tags: { place: 'village' } },
      { type: 'node', id: 3, lat: 31.6, lon: 34.5, tags: { amenity: 'bench', name: 'ספסל' } },
    ]);
    expect(found).toEqual([
      { feature: 'place', osmId: 1, kind: 'village', name: 'סולם', wkt: 'POINT(34.5 31.6)', area: false },
    ]);
  });

  it('calls a main road by its number, and a local street by its name', () => {
    const found = osmFeaturesOf([
      { type: 'way', id: 4, geometry: points, tags: { highway: 'primary', ref: '65', name: 'דרך ארוכה' } },
      { type: 'way', id: 5, geometry: points, tags: { highway: 'residential', ref: '7', name: 'הגפן' } },
    ]);
    expect(found.map((f) => f.name)).toEqual(['כביש 65', 'הגפן']);
  });
});
