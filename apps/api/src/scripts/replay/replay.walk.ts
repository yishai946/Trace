import { search, type Effort, type SearchCell } from './replay.search';

/** A searcher walking an area: its cells, in the order they are walked, and the effort of this walk. */
export interface Team {
  cells: SearchCell[];
  effort: Effort;
}

/**
 * Walks up to `meters` of the team's area, each cell once and in order, and adds what was covered to `total` and the
 * keys walked to `touched`. A finished area is emptied. Returns the meters not used.
 */
export function walkArea(team: Team, total: Effort, meters: number, sweepFactor: number, touched: Set<string>): number {
  const before = new Map(team.effort.coverage);
  const inOrder = (cell: SearchCell, done: number) => (done > 0 ? 0 : 1 / (1 + team.cells.indexOf(cell)));
  let left = meters;
  for (const key of search(team.effort, team.cells, inOrder, meters, sweepFactor)) {
    const added = (team.effort.coverage.get(key) ?? 0) - (before.get(key) ?? 0);
    total.coverage.set(key, (total.coverage.get(key) ?? 0) + added);
    touched.add(key);
    const cell = team.cells.find((c) => c.key === key);
    if (cell) left -= (added * cell.areaSquareMeters) / (cell.sweepMeters * sweepFactor);
  }
  if (team.effort.current === null && team.cells.every((c) => team.effort.coverage.has(c.key))) team.cells = [];
  return left;
}
