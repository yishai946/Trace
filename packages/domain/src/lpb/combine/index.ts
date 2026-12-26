import { discWithin } from './lens';

/** One cell of the probability grid, with the layers already reduced to one weight. */
export interface CombineCell {
  /** Meters from the last known point to the middle of the cell. */
  distanceMeters: number;
  areaSquareMeters: number;
  /** Terrain weight (#591, #592): 0 blocks the cell, 1 changes nothing. */
  weight: number;
}

/** What the combination needs of the distance layer (#590): its CDF and the map edge. */
export interface MassModel {
  maxMeters: number;
  rowProbability: number;
  cdf(meters: number): number;
}

export interface CombineOptions {
  /** Width of a distance ring, meters. Default: a hundredth of the map reach. */
  ringWidthMeters?: number;
}

export interface CombinedRing {
  fromMeters: number;
  toMeters: number;
  /** The ring's mass from the distance layer alone: F(to) - F(from). */
  mass: number;
  cells: number;
  /** The ring held no cell with weight, so its mass went to the rest of the world. */
  movedToRow: boolean;
}

export interface CombinedProbabilities {
  /** Probability of each cell, in the order given. Cells past the map edge get 0. */
  probabilities: number[];
  /** What is not in any cell: the model's rest of world plus the mass of rings with nowhere to put it. */
  rowProbability: number;
  rings: CombinedRing[];
}

const DEFAULT_RING_COUNT = 100;

function validate(cell: CombineCell): void {
  const { distanceMeters, areaSquareMeters, weight } = cell;
  if (
    !(distanceMeters >= 0) ||
    !(areaSquareMeters > 0) ||
    !Number.isFinite(areaSquareMeters) ||
    !(weight >= 0) ||
    !Number.isFinite(weight)
  ) {
    throw new RangeError('A cell needs a distance of 0 or more, a finite area above 0 and a weight of 0 or more');
  }
}

/**
 * Joins every ring that holds no cell to the next ring that does, so that the mass of a ring never falls on ground
 * where the grid has no cell. A ring is empty when it is narrower than the gap between the middles of the cells, which
 * happens near the center when the cells are wide. The empty rings at the far end join the last ring that has cells.
 * Returns, for each of the ring slots, the group (a merged ring) it belongs to. With no cell in any ring, every ring
 * stays alone.
 */
function groupsOf(counts: readonly number[]): number[] {
  let last = -1;
  counts.forEach((count, index) => {
    if (count > 0) last = index;
  });
  if (last < 0) return counts.map((_, index) => index);
  const groups: number[] = [];
  let group = 0;
  counts.forEach((count, index) => {
    groups.push(group);
    if (count > 0 && index < last) group += 1;
  });
  return groups;
}

/** The part of a cell in one ring slot: `share` of its area, between 0 and 1. */
interface SlotShare {
  slot: number;
  share: number;
}

/**
 * How a cell is cut between the ring slots: the cell is the disc of the same area, and each slot gets the part of that
 * disc inside it. So a ring's edge moving by a meter moves a meter's worth of area from one ring to the next, not a
 * whole cell, and a cell wider than a ring is shared by several. A cell whose middle is at the map edge or beyond gets
 * nothing, and the part of a cell past the edge is left out.
 */
function slotsOfCell(
  cell: CombineCell,
  maxMeters: number,
  slotOf: (meters: number) => number,
  edge: (slot: number) => number,
): SlotShare[] {
  if (cell.distanceMeters >= maxMeters) return [];
  const rho = Math.sqrt(cell.areaSquareMeters / Math.PI);
  const first = slotOf(Math.max(0, cell.distanceMeters - rho));
  const last = slotOf(Math.min(maxMeters, cell.distanceMeters + rho));
  const shares: SlotShare[] = [];
  for (let slot = first; slot <= last; slot++) {
    const inside =
      discWithin(edge(slot + 1), cell.distanceMeters, rho) - discWithin(edge(slot), cell.distanceMeters, rho);
    if (inside > 0) shares.push({ slot, share: inside / (Math.PI * rho * rho) });
  }
  return shares;
}

/**
 * Puts the layers together. The mass of each distance ring comes only from the distance layer, m = F(r2) - F(r1)
 * (decision 3, #582): the terrain weights only share it out inside the ring, p(x) = m * sum(w a) / sum(w A) over the
 * parts `a` of the cells that lie in the ring. So no weight, however large, changes the distribution by distance, and
 * the distance is not counted twice. A cell is shared between the rings it reaches by area, not put whole in the ring of
 * its middle (#878). A ring whose cells all weigh zero (a ring that is all sea) hands its mass to the rest of the world.
 * A ring that no cell reaches because the cells are narrower than it is joined to its neighbor (`groupsOf`), so mass is
 * lost to the rest of the world only where the ground is blocked or past the map (#876).
 */
export function combineLayers(
  cells: readonly CombineCell[],
  model: MassModel,
  options: CombineOptions = {},
): CombinedProbabilities {
  cells.forEach(validate);
  const width = options.ringWidthMeters ?? model.maxMeters / DEFAULT_RING_COUNT;
  if (!(width > 0) || !Number.isFinite(width)) throw new RangeError('The ring width must be a number above 0');
  const slotCount = Math.max(1, Math.ceil(model.maxMeters / width - 1e-9));
  const slotOf = (meters: number) => Math.min(slotCount - 1, Math.floor(meters / width));
  const edge = (slot: number) => Math.min(model.maxMeters, slot * width);
  const shares = cells.map((cell) => slotsOfCell(cell, model.maxMeters, slotOf, edge));
  const reached = new Array<number>(slotCount).fill(0);
  shares.forEach((own, index) => {
    for (const { slot, share } of own)
      reached[slot] = (reached[slot] ?? 0) + share * (cells[index]?.areaSquareMeters ?? 0);
  });
  const groups = groupsOf(reached);
  const ringCount = (groups.at(-1) ?? 0) + 1;
  const firstSlot = Array.from({ length: ringCount }, (_, ring) => groups.indexOf(ring));
  const weightSum = new Array<number>(ringCount).fill(0);
  const counts = new Array<number>(ringCount).fill(0);
  shares.forEach((own, index) => {
    const cell = cells[index];
    if (!cell) return;
    for (const ring of new Set(own.map(({ slot }) => groups[slot] ?? 0))) counts[ring] = (counts[ring] ?? 0) + 1;
    for (const { slot, share } of own) {
      const ring = groups[slot] ?? 0;
      weightSum[ring] = (weightSum[ring] ?? 0) + cell.weight * cell.areaSquareMeters * share;
    }
  });
  const rings: CombinedRing[] = Array.from({ length: ringCount }, (_, index) => {
    const fromMeters = edge(firstSlot[index] ?? 0);
    const toMeters = index + 1 < ringCount ? edge(firstSlot[index + 1] ?? slotCount) : model.maxMeters;
    return {
      fromMeters,
      toMeters,
      mass: model.cdf(toMeters) - model.cdf(fromMeters),
      cells: counts[index] ?? 0,
      movedToRow: (weightSum[index] ?? 0) <= 0,
    };
  });
  const probabilities = cells.map((cell, index) => {
    let probability = 0;
    for (const { slot, share } of shares[index] ?? []) {
      const ring = groups[slot] ?? 0;
      const total = weightSum[ring] ?? 0;
      if (total > 0) probability += ((rings[ring]?.mass ?? 0) * cell.weight * cell.areaSquareMeters * share) / total;
    }
    return probability;
  });
  const moved = rings.reduce((sum, ring) => (ring.movedToRow ? sum + ring.mass : sum), 0);
  return { probabilities, rowProbability: model.rowProbability + moved, rings };
}
