import { distanceMeters } from '../geometry';
import type { LngLat } from '../types';

/** One clue as the map sees it: where, how much of the whole probability it takes and how wide it spreads. */
export interface ClueInput {
  position: LngLat;
  mass: number;
  spreadMeters: number;
}

export interface ClueLayerResult {
  /** The probability of each cell after the clues, in the order given. */
  probabilities: number[];
  rowProbability: number;
  /** For each clue, in the order given: whether the map reaches it. A clue beyond the map's edge changes nothing. */
  applied: boolean[];
}

const finite = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);

/**
 * Adds clues to a map while keeping its total (decision 114, #842): the map keeps `1 - S` of its probability and each
 * clue puts its mass `m` on the cells around it, as a bell shape normalized over the cells so that exactly `m` lands in
 * them. `S` is the sum of the masses of the clues the map reaches, held to `maxTotalMass`. The rest of the world keeps
 * its share of the `1 - S`. A cell is never smaller than a clue's spread allows: the bell is at least one cell wide.
 */
export function addClues(
  cells: readonly { center: LngLat; p: number }[],
  rowProbability: number,
  clues: readonly ClueInput[],
  options: { cellRadiusMeters: number; maxTotalMass: number },
): ClueLayerResult {
  const bells = clues.map((clue) => {
    const spread = Math.max(finite(clue.spreadMeters), finite(options.cellRadiusMeters), 1);
    const weights = cells.map(({ center }) =>
      Math.exp(-(distanceMeters(clue.position, center) ** 2) / (2 * spread ** 2)),
    );
    const sum = weights.reduce((total, weight) => total + weight, 0);
    return { mass: finite(clue.mass), weights, sum };
  });
  const reached = bells.map((bell) => bell.sum > 1e-12 && bell.mass > 0);
  const wanted = bells.reduce((total, bell, index) => total + (reached[index] ? bell.mass : 0), 0);
  const total = Math.min(wanted, finite(options.maxTotalMass));
  const scale = wanted > 0 ? total / wanted : 0;
  const probabilities = cells.map(({ p }, index) => {
    let value = (1 - total) * finite(p);
    for (const [clueIndex, bell] of bells.entries()) {
      if (reached[clueIndex]) value += ((bell.mass * scale) / bell.sum) * (bell.weights[index] ?? 0);
    }
    return value;
  });
  return { probabilities, rowProbability: (1 - total) * finite(rowProbability), applied: reached };
}
