import { probabilityOfDetection } from '@trace/geo';

/** A cell the searchers can be sent to, as the replay sees it. */
export interface SearchCell {
  key: string;
  areaSquareMeters: number;
  /** Sweep width by day, meters; 0 when the ground is not searched on foot. */
  sweepMeters: number;
}

/** The effort put on each cell so far, by its key: `coverage` is what detects, `track` is what the pass walked. */
export interface Effort {
  coverage: Map<string, number>;
  track: Map<string, number>;
  /** The cell each pass is on; it is finished before another is chosen. */
  current: string | null;
}

export const newEffort = (): Effort => ({ coverage: new Map(), track: new Map(), current: null });

/** A pass walks what gives a coverage of 1 by day: the area over the sweep width. */
export const passMeters = (cell: SearchCell) => cell.areaSquareMeters / cell.sweepMeters;

/** What is left of a cell's probability after what was searched (Koopman). The order needs no normalising. */
export const remaining = (p: number, coverage: number) => p * (1 - probabilityOfDetection(coverage));

/**
 * Walks `meters` of search track: the pass in hand first, then the cell with the highest `score`, one full pass each.
 * `sweepFactor` lowers the sweep width (night). Returns the keys searched. Cells with a score of 0 are not walked.
 */
export function search<C extends SearchCell>(
  effort: Effort,
  cells: readonly C[],
  score: (cell: C, coverage: number) => number,
  meters: number,
  sweepFactor: number,
): Set<string> {
  const byKey = new Map(cells.map((cell) => [cell.key, cell]));
  const touched = new Set<string>();
  let left = meters;
  while (left > 1e-6) {
    let cell = effort.current ? byKey.get(effort.current) : undefined;
    if (!cell) {
      let best = 0;
      for (const candidate of cells) {
        if (candidate.sweepMeters <= 0) continue;
        const value = score(candidate, effort.coverage.get(candidate.key) ?? 0);
        if (value > best) [best, cell] = [value, candidate];
      }
    }
    if (!cell) break;
    const walked = effort.track.get(cell.key) ?? 0;
    const step = Math.min(left, passMeters(cell) - walked);
    left -= step;
    const added = (step * cell.sweepMeters * sweepFactor) / cell.areaSquareMeters;
    effort.coverage.set(cell.key, (effort.coverage.get(cell.key) ?? 0) + added);
    const done = walked + step >= passMeters(cell) - 1e-6;
    effort.track.set(cell.key, done ? 0 : walked + step);
    effort.current = done ? null : cell.key;
    touched.add(cell.key);
  }
  return touched;
}
