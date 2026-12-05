import { distanceMeters, HEX_AREA_SQUARE_METERS } from '@trace/geo';
import type { MissionPolygon, PolygonCoverageCells } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { coverageOverlay, gridOverlay } from '.';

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
  it('draws each covered cell as a 4 m hexagon with its visitors, in the polygon status', () => {
    const [coverage] = coverageOverlay([polygon], [entry([{ q: 1, r: 0, visitors: 3 }])]);
    expect(coverage).toMatchObject({ polygonId: polygon.id, status: 'active' });
    expect(coverage?.cells).toHaveLength(1);
    const cell = coverage?.cells[0];
    expect(cell?.visitors).toBe(3);
    expect(cell?.ring).toHaveLength(7);
  });

  it('leaves out a polygon without covered cells and one that is not on the map', () => {
    expect(coverageOverlay([polygon], [entry([])])).toEqual([]);
    expect(coverageOverlay([], [entry([{ q: 0, r: 0, visitors: 1 }])])).toEqual([]);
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
