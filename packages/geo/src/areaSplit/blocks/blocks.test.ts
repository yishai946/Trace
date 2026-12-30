import intersect from '@turf/intersect';
import area from '@turf/area';
import { describe, expect, it } from 'vitest';
import { areaSquareMeters, isValidPolygon } from '../../geometry';
import { hexCenter, type HexCell } from '../../hexGrid';
import type { LngLat } from '../../types';
import { splitByBlocks, type BlockArea, type BlockCell, type BlockInput, type BlockLine } from '.';

const ORIGIN: LngLat = [35.2, 32.6];
const SIZE = 100;
const M_LAT = 111_195;
const M_LNG = M_LAT * Math.cos((ORIGIN[1] * Math.PI) / 180);
/** A point `x` meters east and `y` meters north of the origin. */
const at = (x: number, y: number): LngLat => [ORIGIN[0] + x / M_LNG, ORIGIN[1] + y / M_LAT];

/** The cells within `radius` rings of the origin, each worth the same and taking `cost` minutes. */
function disc(radius: number, make: (cell: HexCell) => Partial<BlockCell> = () => ({}), cost = 100): BlockCell[] {
  const cells: BlockCell[] = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
      cells.push({ cell: { q, r }, probability: 0.01, cost, ...make({ q, r }) });
    }
  }
  return cells;
}

const input = (cells: BlockCell[], extra: Partial<BlockInput> = {}): BlockInput => ({
  origin: ORIGIN,
  size: SIZE,
  cells,
  lines: [],
  cap: 300,
  ...extra,
});

const line = (rank: number, ...points: [number, number][]): BlockLine => ({
  rank,
  points: points.map(([x, y]) => at(x, y)),
});

const xs = (polygon: BlockArea['polygon']) =>
  (polygon.coordinates[0] ?? []).map((p) => ((p[0] ?? 0) - ORIGIN[0]) * M_LNG);

describe('splitByBlocks', () => {
  it('gives nothing for no cells', () => {
    expect(splitByBlocks(input([]))).toEqual([]);
  });

  it('cuts open ground with no lines into compact areas of about one team, with no gap or overlap', () => {
    const cells = disc(5);
    const areas = splitByBlocks(input(cells));
    const total = cells.reduce((sum, cell) => sum + cell.cost, 0);
    expect(areas.length).toBeGreaterThanOrEqual(Math.floor(total / 300));
    for (const one of areas) {
      expect(one.cost).toBeLessThanOrEqual(300 * 1.3);
      expect(isValidPolygon(one.polygon)).toBe(true);
    }
    for (const [i, a] of areas.entries()) {
      for (const b of areas.slice(i + 1)) {
        const shared = intersect({
          type: 'FeatureCollection',
          features: [
            { type: 'Feature', properties: {}, geometry: a.polygon },
            { type: 'Feature', properties: {}, geometry: b.polygon },
          ],
        });
        expect(shared ? area(shared) : 0).toBeLessThan(25);
      }
    }
  });

  it('puts the border of two areas on the road between them', () => {
    const road = line(1, [0, -2000], [0, 2000]);
    const areas = splitByBlocks(
      input(
        disc(4, () => ({}), 40),
        { lines: [road], cap: 1800 },
      ),
    );
    expect(areas).toHaveLength(2);
    for (const one of areas) {
      const east = xs(one.polygon);
      expect(east.every((x) => x <= 30) || east.every((x) => x >= -30)).toBe(true);
    }
    const near = areas.flatMap((one) => xs(one.polygon).filter((x) => Math.abs(x) <= 30));
    expect(near.length).toBeGreaterThan(3);
  });

  it('does not join the two sides of a motorway or a river, even to take up a small piece', () => {
    const wall = line(3, [0, -2000], [0, 2000]);
    const cells = disc(4, ({ q, r }) => (q + r / 2 < 0 ? { cost: 20 } : {}));
    for (const one of splitByBlocks(input(cells, { lines: [wall], cap: 1800 }))) {
      const east = xs(one.polygon);
      expect(east.every((x) => x <= 30) || east.every((x) => x >= -30)).toBe(true);
    }
  });

  it('finishes an area on the nearest line past the edge of the zone instead of on the edge of its cells', () => {
    const cells = disc(2);
    const edge = Math.max(...cells.map(({ cell }) => hexCenter(ORIGIN, cell, SIZE)[0]));
    // Past the edge of the zone's cells, but within the margin an area may reach.
    const reach = (edge - ORIGIN[0]) * M_LNG + SIZE * 0.87 + 40;
    const road = line(1, [reach, -2000], [reach, 2000]);
    const [only] = splitByBlocks(input(cells, { lines: [road], cap: 5000 }));
    const east = Math.max(...xs(only?.polygon ?? { type: 'Polygon', coordinates: [] }));
    expect(east).toBeGreaterThan(reach - 25);
    expect(east).toBeLessThan(reach + 25);
  });

  it('keeps clear of the ground an area already holds', () => {
    const held = {
      type: 'Polygon' as const,
      coordinates: [[at(-150, -150), at(150, -150), at(150, 150), at(-150, 150), at(-150, -150)]],
    };
    const areas = splitByBlocks(input(disc(4), { held: [held], cap: 600 }));
    expect(areas.length).toBeGreaterThan(1);
    for (const one of areas) {
      const shared = intersect({
        type: 'FeatureCollection',
        features: [
          { type: 'Feature', properties: {}, geometry: one.polygon },
          { type: 'Feature', properties: {}, geometry: held },
        ],
      });
      expect(shared ? area(shared) : 0).toBeLessThan(5);
    }
  });

  it('does not draw an area round ground that cannot be searched', () => {
    const closed = disc(1).map(({ cell }) => cell);
    const cells = disc(4).filter(({ cell }) => !closed.some((c) => c.q === cell.q && c.r === cell.r));
    for (const one of splitByBlocks(input(cells, { closed, cap: 600 }))) {
      expect(areaSquareMeters(one.polygon)).toBeGreaterThan(0);
      expect(isValidPolygon(one.polygon)).toBe(true);
    }
  });

  it('leaves out a strip between two hard lines that no team would search', () => {
    const lines = [line(3, [-20, -2000], [-20, 2000]), line(3, [20, -2000], [20, 2000])];
    const areas = splitByBlocks(input(disc(4), { lines, cap: 800 }));
    for (const one of areas) expect(one.cost).toBeGreaterThan(100);
  });

  it('keeps built-up ground apart from the open ground beside it', () => {
    const buildings: LngLat[] = [];
    for (let x = 20; x < 500; x += 12) for (let y = -500; y < 500; y += 12) buildings.push(at(x, y));
    const areas = splitByBlocks(input(disc(4), { buildings, cap: 900 }));
    const mixed = areas.filter((one) => {
      const east = xs(one.polygon);
      return east.some((x) => x < -100) && east.some((x) => x > 250);
    });
    expect(areas.length).toBeGreaterThan(1);
    expect(mixed.length).toBeLessThanOrEqual(1);
  });

  it('gives the same areas for the same input, the most worth searching first', () => {
    const cells = disc(5, ({ q }) => ({ probability: q > 2 ? 0.05 : 0.01 }));
    const one = splitByBlocks(input(cells));
    expect(splitByBlocks(input(cells))).toEqual(one);
    expect(one.map((a) => a.priority)).toEqual(one.map((_, i) => i + 1));
    const value = (a: BlockArea) => a.probability / a.cost;
    expect(value(one[0]!)).toBeGreaterThanOrEqual(value(one[one.length - 1]!));
  });

  it('joins no more areas than the teams asked for', () => {
    const areas = splitByBlocks(input(disc(5), { teams: 3, cap: 200 }));
    expect(areas.length).toBeLessThanOrEqual(3);
  });

  it('gives nothing when an existing area holds the whole zone', () => {
    const held = {
      type: 'Polygon' as const,
      coordinates: [[at(-3000, -3000), at(3000, -3000), at(3000, 3000), at(-3000, 3000), at(-3000, -3000)]],
    };
    expect(splitByBlocks(input(disc(3), { held: [held], cap: 600 }))).toEqual([]);
  });

  it('counts only what is left of an area once an existing area is cut out of it', () => {
    const held = {
      type: 'Polygon' as const,
      coordinates: [[at(-150, -3000), at(150, -3000), at(150, 3000), at(-150, 3000), at(-150, -3000)]],
    };
    const cells = disc(4);
    const whole = splitByBlocks(input(cells, { cap: 5000 }));
    const cut = splitByBlocks(input(cells, { held: [held], cap: 5000 }));
    const sum = (areas: BlockArea[], key: 'cost' | 'probability') => areas.reduce((total, one) => total + one[key], 0);
    expect(sum(cut, 'cost')).toBeLessThan(sum(whole, 'cost') * 0.9);
    expect(sum(cut, 'probability')).toBeLessThan(sum(whole, 'probability') * 0.9);
  });
});
