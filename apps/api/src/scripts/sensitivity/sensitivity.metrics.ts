import type { MapSnapshot } from './sensitivity.engine';

/** How far a changed map is from the baseline map of the same scenario. */
export interface Difference {
  /** The part of the whole probability (0 to 1) that sits in different cells in the two maps: half the sum of the cell differences. */
  moved: number;
  /** Overlap (Jaccard, 0 to 1) of the cells inside the 50% Containment line of the two maps. 1 means the same cells. */
  overlap50: number;
  /** Spearman rank correlation of the cells' probabilities (1 means the same order). */
  spearman: number;
  /** Largest change, in percentage points, of the chance (POA) of one fixed zone. */
  maxZoneShift: number;
  /** Mean change over the fixed zones, in percentage points. */
  meanZoneShift: number;
  /** Change of the chance of the rest of the world, in percentage points. */
  restOfWorldShift: number;
}

/** The cells that hold the first `level` of the probability, most likely first (the Containment line of that level). */
export function containmentCells(map: MapSnapshot, level: number): Set<string> {
  const order = map.probabilities
    .map((_, index) => index)
    .sort((a, b) => (map.probabilities[b] ?? 0) - (map.probabilities[a] ?? 0));
  const inside = new Set<string>();
  let sum = 0;
  for (const index of order) {
    if (sum >= level - 1e-12) break;
    sum += map.probabilities[index] ?? 0;
    inside.add(map.keys[index] ?? '');
  }
  return inside;
}

export function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let common = 0;
  for (const key of a) if (b.has(key)) common += 1;
  const union = a.size + b.size - common;
  return union === 0 ? 1 : common / union;
}

/** Ranks from 1, tied values sharing their mean rank. */
function ranksOf(values: readonly number[]): number[] {
  const order = values.map((_, index) => index).sort((a, b) => (values[a] ?? 0) - (values[b] ?? 0));
  const ranks = new Array<number>(values.length).fill(0);
  let start = 0;
  while (start < order.length) {
    let end = start;
    while (end + 1 < order.length && values[order[end + 1] ?? 0] === values[order[start] ?? 0]) end += 1;
    for (let at = start; at <= end; at++) ranks[order[at] ?? 0] = (start + end) / 2 + 1;
    start = end + 1;
  }
  return ranks;
}

/** Pearson correlation of the ranks, which is Spearman's coefficient; 1 when either side has no spread to compare. */
export function spearman(a: readonly number[], b: readonly number[]): number {
  const [ra, rb] = [ranksOf(a), ranksOf(b)];
  const mean = (a.length + 1) / 2;
  let cross = 0;
  let varA = 0;
  let varB = 0;
  for (let index = 0; index < a.length; index++) {
    const da = (ra[index] ?? 0) - mean;
    const db = (rb[index] ?? 0) - mean;
    cross += da * db;
    varA += da * da;
    varB += db * db;
  }
  return varA === 0 || varB === 0 ? 1 : cross / Math.sqrt(varA * varB);
}

const SECTORS = 8;

/** The zone of a spot: one of 8 compass sectors and one of 5 bands cut at the baseline's 25, 50, 75 and 95% radii. */
function zoneOf(x: number, y: number, radii: readonly number[]): number {
  const bearing = (Math.atan2(x, y) + 2 * Math.PI) % (2 * Math.PI);
  const sector = Math.floor(((bearing + Math.PI / SECTORS) % (2 * Math.PI)) / ((2 * Math.PI) / SECTORS));
  const distance = Math.hypot(x, y);
  const band = radii.filter((radius) => distance >= radius).length;
  return band * SECTORS + sector;
}

/** The chance (0 to 1) of every fixed zone: the sum of the probabilities of the cells whose middle lies in it. */
export function zoneChances(map: MapSnapshot, radii: readonly number[]): number[] {
  const zones = new Array<number>((radii.length + 1) * SECTORS).fill(0);
  map.probabilities.forEach((p, index) => {
    const zone = zoneOf(map.x[index] ?? 0, map.y[index] ?? 0, radii);
    zones[zone] = (zones[zone] ?? 0) + p;
  });
  return zones;
}

/** How much `changed` differs from `base`. The fixed zones are cut by the baseline's radii, so both maps share them. */
function movedMass(base: MapSnapshot, changed: MapSnapshot): number {
  const baseByKey = new Map(base.keys.map((key, index) => [key, base.probabilities[index] ?? 0]));
  let difference = Math.abs(base.rowProbability - changed.rowProbability);
  changed.keys.forEach((key, index) => {
    difference += Math.abs((baseByKey.get(key) ?? 0) - (changed.probabilities[index] ?? 0));
    baseByKey.delete(key);
  });
  for (const left of baseByKey.values()) difference += left;
  return difference / 2;
}

export function compareMaps(base: MapSnapshot, changed: MapSnapshot): Difference {
  const changedByKey = new Map(changed.keys.map((key, index) => [key, changed.probabilities[index] ?? 0]));
  const aligned = base.keys.map((key) => changedByKey.get(key) ?? 0);
  const baseZones = zoneChances(base, base.radiiMeters);
  const changedZones = zoneChances(changed, base.radiiMeters);
  const shifts = baseZones.map((chance, index) => Math.abs((changedZones[index] ?? 0) - chance) * 100);
  return {
    moved: movedMass(base, changed),
    overlap50: jaccard(containmentCells(base, 0.5), containmentCells(changed, 0.5)),
    spearman: spearman(base.probabilities, aligned),
    maxZoneShift: Math.max(...shifts),
    meanZoneShift: shifts.reduce((sum, shift) => sum + shift, 0) / shifts.length,
    restOfWorldShift: Math.abs(changed.rowProbability - base.rowProbability) * 100,
  };
}
