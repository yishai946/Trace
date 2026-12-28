import type { ProbabilityMap } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { probabilityOverlay } from './index';

/** A hexagon of cells (radius 4) whose probability falls with the ring: rings 0-1 are the 25% line, 0-2 the 50%, 0-3 the 95%. */
function disc(radius: number, centers: { q: number; r: number }[]) {
  const cells = [];
  for (const center of centers) {
    for (let q = -radius; q <= radius; q++) {
      for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
        const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r));
        const p = [0.05, 0.02, 0.01, 0.004, 0.0005][ring] ?? 0;
        cells.push({ q: q + center.q, r: r + center.r, p, pInitial: p, weight: 1 });
      }
    }
  }
  return cells;
}

const mapOf = (cells: ProbabilityMap['cells']): ProbabilityMap => ({
  version: 1,
  createdAt: '2026-12-25T10:00:00.000Z',
  updatedAt: '2026-12-25T10:00:00.000Z',
  origin: [34.78, 32.08],
  cellSizeMeters: 30,
  radius95Meters: 1000,
  rangeRadiusMeters: 1200,
  rowProbability: 0.01,
  terrain: 'ready',
  cells,
  containment: [
    { level: 0.25, cells: 7, minProbability: 0.02 },
    { level: 0.5, cells: 19, minProbability: 0.01 },
    { level: 0.95, cells: 37, minProbability: 0.004 },
  ],
});

describe('the areas of the probability map', () => {
  const map = mapOf(disc(4, [{ q: 0, r: 0 }]));
  const overlay = probabilityOverlay(map);

  it('has one area per band between the lines, and every cell is in one', () => {
    expect(overlay.patches).toHaveLength(4);
    expect(overlay.cells.every((cell) => overlay.patches.some((patch) => patch.id === cell.patch))).toBe(true);
  });

  it('totals the probability of the cells of an area, with its size and outline', () => {
    const inner = overlay.patches.find(
      (patch) => patch.id === overlay.cells.find((c) => c.q === 0 && c.r === 0)?.patch,
    );
    // The center, and the ring of six around it: 0.05 + 6 * 0.02.
    expect(inner?.p).toBeCloseTo(0.05 + 6 * 0.02, 10);
    expect(inner?.areaSquareMeters).toBeCloseTo(7 * ((3 * Math.sqrt(3)) / 2) * 30 ** 2, 5);
    expect(inner?.rings.length).toBeGreaterThan(0);
  });

  it('puts cells of the same band in one area and cells of different bands in different ones', () => {
    const at = (q: number, r: number) => overlay.cells.find((cell) => cell.q === q && cell.r === r)?.patch;
    expect(at(2, 0)).toBe(at(-2, 0));
    expect(at(0, 0)).not.toBe(at(2, 0));
    expect(at(2, 0)).not.toBe(at(3, 0));
  });

  it('keeps two separate clusters as two areas, each with its own total', () => {
    const two = probabilityOverlay(
      mapOf(
        disc(4, [
          { q: 0, r: 0 },
          { q: 30, r: 0 },
        ]),
      ),
    );
    const centers = two.cells.filter((cell) => cell.p === 0.05);
    expect(centers).toHaveLength(2);
    const [first, second] = centers;
    expect(first?.patch).not.toBe(second?.patch);
    const totals = two.patches.filter((patch) => patch.id === first?.patch || patch.id === second?.patch);
    expect(totals[0]?.p).toBeCloseTo(totals[1]?.p ?? 0, 10);
  });

  it('joins a sliver of a few cells to the area beside it', () => {
    const sliver = [
      { q: 5, r: 0, p: 0.0005, pInitial: 0.0005, weight: 1 },
      ...[
        [6, 0],
        [7, 0],
        [6, 1],
      ].map(([q = 0, r = 0]) => ({ q, r, p: 0.005, pInitial: 0.005, weight: 1 })),
    ];
    const joined = probabilityOverlay(mapOf([...disc(4, [{ q: 0, r: 0 }]), ...sliver]));
    expect(joined.patches).toHaveLength(4);
    const at = (q: number, r: number) => joined.cells.find((cell) => cell.q === q && cell.r === r)?.patch;
    expect(at(6, 0)).toBe(at(5, 0));
  });
});
