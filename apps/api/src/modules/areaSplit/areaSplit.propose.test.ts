import { barrierKey, hexCenter, type LngLat } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { proposeAreas, type ProposalCell, type ProposalInput } from './areaSplit.propose';

const ORIGIN: LngLat = [35.1, 31.8];
const SIZE = 24;

const disc = (radius: number, make: (q: number, r: number) => Partial<ProposalCell> = () => ({})): ProposalCell[] => {
  const cells: ProposalCell[] = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
      cells.push({ q, r, p: 0.001, landCover: 'grass', slopeMeanDeg: 5, unmapped: false, ...make(q, r) });
    }
  }
  return cells;
};

const input = (cells: ProposalCell[], extra: Partial<ProposalInput> = {}): ProposalInput => ({
  origin: ORIGIN,
  cellSizeMeters: SIZE,
  cells,
  barriers: new Set(),
  maxMinutes: 60,
  inAreasCells: 0,
  ...extra,
});

describe('proposeAreas', () => {
  it('splits the cells into polygons that hold the probability, the most worth searching first', () => {
    const response = proposeAreas(input(disc(14, (q) => ({ p: q > 7 ? 0.01 : 0.001 }))));
    expect(response.status).toBe('ready');
    expect(response.areas.length).toBeGreaterThan(1);
    expect(response.areas.map((area) => area.priority)).toEqual(response.areas.map((_, i) => i + 1));
    for (const area of response.areas) {
      expect(area.polygon.type).toBe('Polygon');
      expect(area.squareKm).toBeGreaterThan(0);
      expect(area.minutes).toBeGreaterThan(0);
    }
    expect(response.areas[0]?.bearingDegrees).toBeGreaterThan(45);
    expect(response.areas[0]?.bearingDegrees).toBeLessThan(135);
  });

  it('joins coarse cells that each take longer than the time asked into areas of several cells', () => {
    const cells = disc(8, () => ({ landCover: 'tree' }));
    const response = proposeAreas(input(cells, { cellSizeMeters: 600, maxMinutes: 60 }));
    expect(response.areas.length).toBeLessThan(cells.length / 3);
    expect(response.areas.some((area) => area.squareKm > 3)).toBe(true);
  });

  it('leaves out ground that cannot be searched on foot and says how much', () => {
    const response = proposeAreas(input(disc(6, (q) => (q > 3 ? { landCover: 'water' } : {}))));
    expect(response.leftOut.unsearchableSquareKm).toBeGreaterThan(0);
    const total = response.areas.reduce((sum, area) => sum + area.squareKm, 0);
    expect(total).toBeGreaterThan(0);
  });

  it('reports the ground an existing area holds', () => {
    const response = proposeAreas(input(disc(4), { inAreasCells: 100 }));
    expect(response.leftOut.inAreasSquareKm).toBeGreaterThan(0);
  });

  it('does not join the two sides of a barrier', () => {
    const cells = [...Array(8).keys()].map((q): ProposalCell => ({
      q,
      r: 0,
      p: 0.01,
      landCover: 'grass',
      slopeMeanDeg: 5,
      unmapped: false,
    }));
    const barriers = new Set([barrierKey({ q: 3, r: 0 }, { q: 4, r: 0 })]);
    const response = proposeAreas(input(cells, { barriers, maxMinutes: 1000 }));
    expect(response.areas).toHaveLength(2);
  });

  it('tells which way and how far each area lies from the last known point', () => {
    const east = hexCenter(ORIGIN, { q: 20, r: 0 }, SIZE);
    const response = proposeAreas(input(disc(2, (q, r) => ({ q: q + 20, r }))));
    const [area] = response.areas;
    expect(area?.bearingDegrees).toBeGreaterThan(80);
    expect(area?.bearingDegrees).toBeLessThan(100);
    expect(area?.distanceMeters).toBeGreaterThan(500);
    expect(east[0]).toBeGreaterThan(ORIGIN[0]);
  });

  it('says how steep an area is', () => {
    const response = proposeAreas(input(disc(3, () => ({ slopeMeanDeg: 30 }))));
    expect(response.areas[0]?.steepShare).toBe(1);
  });

  it('says how much of an area has no terrain data', () => {
    expect(proposeAreas(input(disc(3))).areas[0]?.unmappedShare).toBe(0);
    expect(proposeAreas(input(disc(3, () => ({ unmapped: true })))).areas[0]?.unmappedShare).toBe(1);
    const some = proposeAreas(
      input(
        disc(14, (q, r) => ({ unmapped: q === 0 && r === 0 })),
        { maxMinutes: 1440 },
      ),
    );
    expect(Math.max(...some.areas.map((area) => area.unmappedShare))).toBeGreaterThan(0);
  });

  it('gives nothing for no cells', () => {
    expect(proposeAreas(input([])).areas).toEqual([]);
  });

  it('moves the borders of an area onto a road that runs beside them', () => {
    const lon = ORIGIN[0] + 100 / (111_195 * Math.cos((ORIGIN[1] * Math.PI) / 180));
    const road: LngLat[] = [
      [lon, ORIGIN[1] - 0.01],
      [lon, ORIGIN[1] + 0.01],
    ];
    const cells = disc(14, () => ({ p: 0.01 }));
    const onRoad = (response: ReturnType<typeof proposeAreas>) =>
      response.areas
        .flatMap((area) => area.polygon.coordinates.flat())
        .filter((p) => Math.abs((p[0] ?? 0) - lon) < 1e-7);
    expect(onRoad(proposeAreas(input(cells)))).toHaveLength(0);
    expect(onRoad(proposeAreas(input(cells, { snapLines: [road] }))).length).toBeGreaterThan(3);
  });

  it('proposes only the wave: the areas worth most for their time, and says what the rest holds', () => {
    const cells = disc(14, (q) => ({ p: q > 7 ? 0.01 : 0.001 }));
    const all = proposeAreas(input(cells));
    const wave = proposeAreas(input(cells, { waveSize: 2, waveBasis: { searchers: 1, freeAreas: 0 } }));
    expect(wave.areas).toHaveLength(2);
    expect(wave.areas.map((a) => a.priority)).toEqual(all.areas.slice(0, 2).map((a) => a.priority));
    expect(wave.wave?.total).toBe(all.areas.length);
    const poa = (list: { poa: number }[]) => list.reduce((sum, a) => sum + a.poa, 0);
    expect((wave.wave?.poaInWave ?? 0) + (wave.wave?.poaLeft ?? 0)).toBeCloseTo(poa(all.areas), 3);
    expect(proposeAreas(input(cells, { waveSize: 0 })).areas).toHaveLength(0);
    expect(all.wave).toBeUndefined();
  });
});
