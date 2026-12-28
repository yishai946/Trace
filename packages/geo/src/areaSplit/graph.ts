import { cellKey, type HexCell } from '../hexGrid';

/** One cell of the area to split: how likely the missing person is in it and how long it takes to search. */
export interface SplitCell {
  cell: HexCell;
  /** The cell's share of the probability, any non-negative scale. */
  probability: number;
  /** The search effort of the cell, in any one unit (for example seconds of one team's scan). */
  cost: number;
}

export interface SplitNode extends SplitCell {
  key: string;
  /** The cells that touch this one and are not cut off by a barrier. */
  neighbors: SplitNode[];
}

const STEPS: readonly HexCell[] = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
];

/** The key of the edge between two touching cells, the same whichever one is named first. */
export function edgeKey(a: HexCell, b: HexCell): string {
  const first = cellKey(a);
  const second = cellKey(b);
  return first < second ? `${first}|${second}` : `${second}|${first}`;
}

/** Steps between two cells of one grid. */
export function hexDistance(a: HexCell, b: HexCell): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/**
 * The cells as a graph: two touching cells are joined unless the edge between them is in `barriers`, so a region that
 * grows along the graph never crosses a road, a stream or a cliff.
 */
export function buildGraph(cells: readonly SplitCell[], barriers: ReadonlySet<string>): Map<string, SplitNode> {
  const nodes = new Map<string, SplitNode>();
  for (const item of cells) {
    const key = cellKey(item.cell);
    if (!nodes.has(key)) nodes.set(key, { ...item, key, neighbors: [] });
  }
  for (const node of nodes.values()) {
    for (const step of STEPS) {
      const next = { q: node.cell.q + step.q, r: node.cell.r + step.r };
      const other = nodes.get(cellKey(next));
      if (other && !barriers.has(edgeKey(node.cell, next))) node.neighbors.push(other);
    }
  }
  return nodes;
}
