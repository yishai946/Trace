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
 * Puts the layers together. The mass of each distance ring comes only from the distance layer, m = F(r2) - F(r1)
 * (decision 3, #582): the terrain weights only share it out inside the ring, p(x) = m * w(x) A(x) / sum(w A) over the
 * ring's cells. So no weight, however large, changes the distribution by distance, and the distance is not counted twice.
 * A ring whose cells all weigh zero (a ring that is all sea) hands its mass to the rest of the world.
 */
export function combineLayers(
  cells: readonly CombineCell[],
  model: MassModel,
  options: CombineOptions = {},
): CombinedProbabilities {
  cells.forEach(validate);
  const width = options.ringWidthMeters ?? model.maxMeters / DEFAULT_RING_COUNT;
  if (!(width > 0) || !Number.isFinite(width)) throw new RangeError('The ring width must be a number above 0');
  const ringCount = Math.max(1, Math.ceil(model.maxMeters / width - 1e-9));
  const edge = (index: number) => Math.min(model.maxMeters, index * width);
  const ringOf = (meters: number) => Math.min(ringCount - 1, Math.floor(meters / width));
  const weightSum = new Array<number>(ringCount).fill(0);
  const counts = new Array<number>(ringCount).fill(0);
  cells.forEach((cell) => {
    if (cell.distanceMeters >= model.maxMeters) return;
    const ring = ringOf(cell.distanceMeters);
    weightSum[ring] = (weightSum[ring] ?? 0) + cell.weight * cell.areaSquareMeters;
    counts[ring] = (counts[ring] ?? 0) + 1;
  });
  const rings: CombinedRing[] = Array.from({ length: ringCount }, (_, index) => {
    const fromMeters = edge(index);
    const toMeters = edge(index + 1);
    return {
      fromMeters,
      toMeters,
      mass: model.cdf(toMeters) - model.cdf(fromMeters),
      cells: counts[index] ?? 0,
      movedToRow: (weightSum[index] ?? 0) <= 0,
    };
  });
  const probabilities = cells.map((cell) => {
    if (cell.distanceMeters >= model.maxMeters) return 0;
    const ring = ringOf(cell.distanceMeters);
    const total = weightSum[ring] ?? 0;
    return total > 0 ? ((rings[ring]?.mass ?? 0) * cell.weight * cell.areaSquareMeters) / total : 0;
  });
  const moved = rings.reduce((sum, ring) => (ring.movedToRow ? sum + ring.mass : sum), 0);
  return { probabilities, rowProbability: model.rowProbability + moved, rings };
}
