import type { LngLat } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { changedMissionSources, emptyMissionMapData, SOURCE, toMissionSources, type MapPolygon } from '.';
import { sampleData } from '../fixtures';

describe('mission sources', () => {
  it('labels polygons and formats callsigns', () => {
    const sources = toMissionSources(sampleData);
    expect(sources[SOURCE.polygons].features[0]?.properties?.label).toBe('ואדי צפוני\n82%');
    expect(sources[SOURCE.units].features[0]?.properties?.callsign).toBe('07');
    expect(sources[SOURCE.lkp].features[0]?.properties?.label).toBe('נראה לאחרונה 13:05');
  });

  it('adds the share of the probability map to a polygon label when it is known', () => {
    const [polygon] = sampleData.polygons;
    if (!polygon) throw new Error('fixture has a polygon');
    const label = toMissionSources({ ...sampleData, polygons: [{ ...polygon, chance: '4.5%' }] })[SOURCE.polygons]
      .features[0]?.properties?.label;
    expect(label).toBe('ואדי צפוני\n82%\nסיכוי 4.5%');
  });

  it('gives each polygon one point for its name, so a polygon across map tiles is named once', () => {
    const sources = toMissionSources(sampleData);
    expect(sources[SOURCE.polygonLabels].features.map((f) => f.geometry.type)).toEqual(
      sampleData.polygons.map(() => 'Point'),
    );
    expect(sources[SOURCE.polygonLabels].features[0]?.properties).toEqual(
      sources[SOURCE.polygons].features[0]?.properties,
    );
  });

  it('gives each polygon its area in square kilometers', () => {
    const area = toMissionSources(sampleData)[SOURCE.polygons].features[0]?.properties?.area;
    expect(area).toMatch(/^\d+(\.\d+)? קמ״ר$/);
  });

  it('says from which zoom a polygon has room for a moved name, when crowded names are to be hidden', () => {
    const [polygon] = sampleData.polygons;
    if (!polygon) throw new Error('fixture has a polygon');
    // 0.01 by 0.01 degrees near latitude 31.8: about 233 px wide at zoom 14, under 120 px at zoom 13.
    const square = (side: number): MapPolygon => ({
      ...polygon,
      hideCrowdedName: true,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [35, 31.8],
            [35 + side, 31.8],
            [35 + side, 31.8 + side],
            [35, 31.8 + side],
            [35, 31.8],
          ],
        ],
      },
    });
    const zoom = (p: MapPolygon) =>
      toMissionSources({ ...sampleData, polygons: [p] })[SOURCE.polygonLabels].features[0]?.properties?.nameRoomZoom;
    expect(zoom(square(0.01))).toBe(14);
    expect(zoom(square(0.04))).toBe(12);
    // Framed on a phone at about zoom 13.8 (257 px wide, seen on the emulator): its name must show there.
    expect(zoom(square(0.0127))).toBe(13);
    expect(zoom({ ...square(0.01), hideCrowdedName: undefined })).toBeUndefined();
  });

  it('labels sightings with their number and time, and past LKPs with theirs', () => {
    const sources = toMissionSources(sampleData);
    expect(sources[SOURCE.sightings].features.map((f) => f.properties)).toEqual([
      { id: 's1', label: '1 15:40', suggested: true },
      { id: 's2', label: '2 14:22', suggested: false },
    ]);
    expect(sources[SOURCE.lkpHistory].features[0]?.properties).toEqual({ id: 'old', label: 'נראה לאחרונה 12:10' });
  });

  it('marks only the selected polygon', () => {
    const [polygon] = sampleData.polygons;
    if (!polygon) throw new Error('fixture has a polygon');
    const plain = toMissionSources(sampleData);
    const selected = toMissionSources({ ...sampleData, polygons: [{ ...polygon, selected: true }] });
    expect(plain[SOURCE.polygons].features[0]?.properties?.selected).toBe(false);
    expect(selected[SOURCE.polygons].features[0]?.properties?.selected).toBe(true);
  });

  it('marks a located report with a flag label and leaves the others unlabelled', () => {
    const sources = toMissionSources({
      ...sampleData,
      reports: [
        { id: 'plain', position: [35.1, 31.7], hazard: false },
        { id: 'haz', position: [35.1, 31.7], hazard: true, time: '16:40' },
        { id: 'found', position: [35.1, 31.7], hazard: false, located: true, time: '16:51' },
      ],
    });
    expect(sources[SOURCE.reports].features.map((f) => f.properties)).toEqual([
      { id: 'plain', hazard: false, located: false, label: '' },
      { id: 'haz', hazard: true, located: false, label: '' },
      { id: 'found', hazard: false, located: true, label: 'אותר 16:51' },
    ]);
  });

  it('labels an active SOS with its sender callsign', () => {
    const sources = toMissionSources({ ...sampleData, sos: [{ id: 'sos1', position: [35.1, 31.7], callsign: 7 }] });
    expect(sources[SOURCE.sos].features.map((f) => f.properties)).toEqual([{ id: 'sos1', label: 'SOS 07' }]);
  });

  it('draws the route an SOS phone sent in its walked pieces, without single points', () => {
    const piece: LngLat[] = [
      [35.1, 31.7],
      [35.101, 31.701],
    ];
    const sources = toMissionSources({
      ...sampleData,
      sos: [
        { id: 'sos1', position: [35.1, 31.7], callsign: 7, track: [piece, [[35.11, 31.71]], piece] },
        { id: 'sos2', position: [35.2, 31.7], callsign: 8, track: [[[35.2, 31.7]]] },
      ],
    });
    expect(sources[SOURCE.sosTracks].features).toEqual([
      {
        type: 'Feature',
        geometry: { type: 'MultiLineString', coordinates: [piece, piece] },
        properties: { id: 'sos1' },
      },
    ]);
  });

  it("outlines the open searcher's cells as one multi-polygon, and nothing without them", () => {
    const ring: LngLat[] = [
      [35.1, 31.7],
      [35.1001, 31.7],
      [35.1, 31.7001],
      [35.1, 31.7],
    ];
    expect(toMissionSources({ ...sampleData, focus: [ring] })[SOURCE.coverageFocus].features).toEqual([
      { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: [[ring]] }, properties: {} },
    ]);
    expect(toMissionSources(sampleData)[SOURCE.coverageFocus].features).toEqual([]);
  });

  it('draws one feature per covered cell with its visitors, and one multi-polygon grid per polygon', () => {
    const ring: LngLat[] = [
      [35.1, 31.7],
      [35.1001, 31.7],
      [35.1001, 31.7001],
      [35.1, 31.7],
    ];
    const sources = toMissionSources({
      ...sampleData,
      coverage: [
        {
          polygonId: 'a',
          status: 'active',
          cells: [
            { ring, visitors: 1 },
            { ring, visitors: 3 },
          ],
        },
      ],
      grid: [{ polygonId: 'a', rings: [ring, ring] }],
    });
    expect(sources[SOURCE.coverage].features.map((f) => f.properties)).toEqual([
      { polygonId: 'a', status: 'active', visitors: 1 },
      { polygonId: 'a', status: 'active', visitors: 3 },
    ]);
    expect(sources[SOURCE.grid].features).toHaveLength(1);
    expect(sources[SOURCE.grid].features[0]?.geometry).toMatchObject({ type: 'MultiPolygon' });
  });

  it('rebuilds only the sources whose input changed, so the grid is not sent again on a position update', () => {
    const all = changedMissionSources(null, sampleData);
    expect(Object.keys(all).sort()).toEqual(Object.values(SOURCE).sort());
    const moved = { ...sampleData, units: [...sampleData.units] };
    expect(Object.keys(changedMissionSources(sampleData, moved))).toEqual([SOURCE.units]);
    expect(changedMissionSources(moved, moved)).toEqual({});
  });

  it('draws the coarse cells of the covered ground with their share, apart from the fine ones', () => {
    const ring: LngLat[] = [
      [35.1, 31.7],
      [35.1001, 31.7],
      [35.1001, 31.7001],
      [35.1, 31.7],
    ];
    const sources = toMissionSources({
      ...sampleData,
      coverage: [
        {
          polygonId: 'a',
          status: 'active',
          cells: [{ ring, visitors: 1 }],
          coarse: [{ ring, visitors: 2, share: 0.25 }],
        },
      ],
    });
    expect(sources[SOURCE.coverageCoarse].features.map((f) => f.properties)).toEqual([
      { polygonId: 'a', status: 'active', visitors: 2, share: 0.25 },
    ]);
    expect(sources[SOURCE.coverage].features).toHaveLength(1);
  });
});

describe("the searcher's own polygon", () => {
  const polygon = sampleData.polygons[0];
  const other = polygon && { ...polygon, id: 'b', name: 'B' };
  const properties = (polygons: typeof sampleData.polygons) =>
    toMissionSources({ ...sampleData, polygons })[SOURCE.polygons].features.map((f) => f.properties);

  it('is named "שלי", and the others are marked to be drawn quieter', () => {
    if (!polygon || !other) throw new Error('no sample polygon');
    const [mine, rest] = properties([{ ...polygon, mine: true }, other]);
    expect(mine).toMatchObject({ emphasis: 'mine', label: 'ואדי צפוני · שלי\n82%' });
    expect(rest).toMatchObject({ emphasis: 'other', label: 'B\n82%' });
  });

  it('passes on which way its label moves', () => {
    if (!polygon) throw new Error('no sample polygon');
    expect(properties([{ ...polygon, mine: true, labelShift: 'down' }])[0]).toMatchObject({ labelShift: 'down' });
    expect(properties([polygon])[0]).toMatchObject({ labelShift: 'none' });
  });

  it("marks every polygon as another's for a searcher who is assigned to none of them", () => {
    if (!polygon) throw new Error('no sample polygon');
    expect(properties([{ ...polygon, mine: false }])[0]).toMatchObject({ emphasis: 'other' });
  });

  it("changes nothing where no polygon is the viewer's, as in Command", () => {
    if (!polygon) throw new Error('no sample polygon');
    expect(properties([polygon])[0]).toMatchObject({ emphasis: 'none', label: 'ואדי צפוני\n82%' });
  });
});

const line = (lat: number): LngLat[] => [
  [35.1, lat],
  [35.11, lat],
];

describe('scan routes (#605)', () => {
  it('draws each route as a line labeled with its callsign, dashed while a proposal, and its walked part apart', () => {
    const scanRoutes = [
      { participantId: 'p1', callsign: 4, lines: [line(31.7)], draft: true },
      { participantId: 'p2', callsign: 12, lines: [line(31.71)] },
      { participantId: 'p2', callsign: 12, lines: [line(31.72)], walked: true },
    ];
    const features = toMissionSources({ ...emptyMissionMapData, scanRoutes })[SOURCE.scanRoutes].features;
    expect(features.map((f) => f.properties)).toEqual([
      { participantId: 'p1', label: '04', draft: true, walked: false },
      { participantId: 'p2', label: '12', draft: false, walked: false },
      { participantId: 'p2', label: '12', draft: false, walked: true },
    ]);
    expect(features[0]?.geometry).toEqual({ type: 'MultiLineString', coordinates: scanRoutes[0]?.lines });
  });
});

describe('the point chosen in a list', () => {
  it('is its own source, empty until one is chosen', () => {
    expect(toMissionSources(emptyMissionMapData)[SOURCE.highlight].features).toEqual([]);
    const [ringed] = toMissionSources({ ...emptyMissionMapData, highlight: [35.1, 31.7] })[SOURCE.highlight].features;
    expect(ringed?.geometry).toEqual({ type: 'Point', coordinates: [35.1, 31.7] });
  });
});
