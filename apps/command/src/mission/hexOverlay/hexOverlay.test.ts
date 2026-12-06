import { distanceMeters, HEX_AREA_SQUARE_METERS } from '@trace/geo';
import type { MissionPolygon, PolygonCoverageCells } from '@trace/schemas';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { coarseCells, coverageOverlay, focusRings, gridOverlay, useStableCoverage, useStableGrid } from '.';

const polygon: MissionPolygon = {
  id: '11111111-1111-4111-8111-111111111111',
  missionId: '22222222-2222-4222-8222-222222222222',
  name: 'גזרה',
  status: 'active',
  coverage: null,
  activeSearchers: 0,
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [35.13, 31.78],
        [35.1311, 31.78],
        [35.1311, 31.7803],
        [35.13, 31.7803],
        [35.13, 31.78],
      ],
    ],
  },
  createdAt: '2026-10-03T10:00:00.000Z',
  updatedAt: '2026-10-03T10:00:00.000Z',
};

const entry = (cells: PolygonCoverageCells['cells']): PolygonCoverageCells => ({
  polygonId: polygon.id,
  origin: [35.13, 31.78],
  cells,
});

describe('coverageOverlay', () => {
  it('draws each covered cell as a hexagon with its visitors, in the polygon status', () => {
    const [coverage] = coverageOverlay([polygon], [entry([{ q: 1, r: 0, visitors: 3, participantIds: [] }])]);
    expect(coverage).toMatchObject({ polygonId: polygon.id, status: 'active' });
    expect(coverage?.cells).toHaveLength(1);
    const cell = coverage?.cells[0];
    expect(cell?.visitors).toBe(3);
    expect(cell?.ring).toHaveLength(7);
    expect(coverage?.coarse).toEqual(coarseCells([35.13, 31.78], [{ q: 1, r: 0, visitors: 3 }]));
  });

  it('leaves out a polygon without covered cells and one that is not on the map', () => {
    expect(coverageOverlay([polygon], [entry([])])).toEqual([]);
    expect(coverageOverlay([], [entry([{ q: 0, r: 0, visitors: 1, participantIds: [] }])])).toEqual([]);
  });
});

describe('gridOverlay', () => {
  it('divides the polygon into cells that add up to about its area', () => {
    const [grid] = gridOverlay([polygon], [entry([])]);
    const cells = grid?.rings.length ?? 0;
    const width = distanceMeters([35.13, 31.78], [35.1311, 31.78]);
    const height = distanceMeters([35.13, 31.78], [35.13, 31.7803]);
    // Cells whose center is inside can overshoot a thin polygon a little at its edges (the percent is capped at 100).
    const ratio = (cells * HEX_AREA_SQUARE_METERS) / (width * height);
    expect(ratio).toBeGreaterThan(0.9);
    expect(ratio).toBeLessThan(1.2);
  });

  it('has no grid for a polygon the server has no origin for yet', () => {
    expect(gridOverlay([polygon], [])).toEqual([]);
  });
});

const near = { box: { west: 35.129, south: 31.779, east: 35.132, north: 31.781 }, zoom: 18 };

describe('useStableGrid', () => {
  it('draws no grid zoomed out, and only the visible part zoomed in', () => {
    const far = renderHook(() => useStableGrid([polygon], [entry([])], { ...near, zoom: 15 }));
    expect(far.result.current).toEqual([]);
    const whole = renderHook(() => useStableGrid([polygon], [entry([])], near)).result.current[0]?.rings.length ?? 0;
    const corner = { box: { west: 35.13, south: 31.78, east: 35.1302, north: 31.78005 }, zoom: 18 };
    const part = renderHook(() => useStableGrid([polygon], [entry([])], corner)).result.current[0]?.rings.length ?? 0;
    expect(part).toBeGreaterThan(0);
    expect(part).toBeLessThan(whole);
  });

  it('keeps the same grid while only the Coverage and the covered cells change', () => {
    const { result, rerender } = renderHook(({ polygons, covered }) => useStableGrid(polygons, covered, near), {
      initialProps: { polygons: [polygon], covered: [entry([])] },
    });
    const first = result.current;
    expect(first[0]?.rings.length).toBeGreaterThan(0);
    rerender({
      polygons: [{ ...polygon, coverage: 40 }],
      covered: [entry([{ q: 1, r: 0, visitors: 1, participantIds: [] }])],
    });
    expect(result.current).toBe(first);
    const moved: MissionPolygon = {
      ...polygon,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [35.13, 31.78],
            [35.1322, 31.78],
            [35.1322, 31.7803],
            [35.13, 31.7803],
            [35.13, 31.78],
          ],
        ],
      },
    };
    rerender({ polygons: [moved], covered: [entry([])] });
    expect(result.current).not.toBe(first);
  });
});

describe('coarseCells', () => {
  it('merges neighbouring cells into one coarse cell with their most searchers and the share covered', () => {
    const merged = coarseCells(
      [35.13, 31.78],
      [
        { q: 0, r: 0, visitors: 1 },
        { q: 1, r: 0, visitors: 3 },
        { q: 40, r: 0, visitors: 1 },
      ],
    );
    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ visitors: 3, share: 2 / 16 });
    expect(merged[0]?.ring).toHaveLength(7);
  });
});

describe('useStableCoverage', () => {
  it('keeps the same rings while a polygon changes but its status does not, and draws again on a new status', () => {
    const covered = [entry([{ q: 0, r: 0, visitors: 1, participantIds: [] }])];
    const { result, rerender } = renderHook(({ polygons }) => useStableCoverage(polygons, covered), {
      initialProps: { polygons: [polygon] },
    });
    const first = result.current;
    rerender({ polygons: [{ ...polygon, name: 'אחרת', coverage: 0.4 }] });
    expect(result.current).toBe(first);
    rerender({ polygons: [{ ...polygon, status: 'completed' }] });
    expect(result.current).not.toBe(first);
    expect(result.current[0]?.status).toBe('completed');
  });
});

describe('focusRings', () => {
  it('outlines only the cells the searcher covered, and nothing with no searcher open', () => {
    const covered = [
      entry([
        { q: 0, r: 0, visitors: 2, participantIds: ['a', 'b'] },
        { q: 1, r: 0, visitors: 1, participantIds: ['b'] },
      ]),
    ];
    expect(focusRings(covered, 'a')).toHaveLength(1);
    expect(focusRings(covered, 'b')).toHaveLength(2);
    expect(focusRings(covered, null)).toEqual([]);
  });
});
