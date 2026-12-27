import { cellKey, type HexCell } from '../hexGrid';

const NEIGHBORS: readonly HexCell[] = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
];

/** How a region is tidied for drawing: what to fill, and which small pieces to leave out. */
export interface SmoothHexOptions {
  /** A cell outside the region with at least this many of its six neighbors inside is filled in (a hole, a notch). */
  fillNeighbors?: number;
  /** How many times to fill; a hole of two or three cells needs more than one pass. */
  passes?: number;
  /** A piece of fewer cells than this is left out, unless it is the largest piece: a region is never emptied. */
  minPiece?: number;
}

type Region = Map<string, HexCell>;

const neighborsOf = ({ q, r }: HexCell): HexCell[] => NEIGHBORS.map((step) => ({ q: q + step.q, r: r + step.r }));

/** The cells outside the region that have at least `fillNeighbors` of their six neighbors inside it. */
function cellsToFill(region: Region, fillNeighbors: number): Region {
  const additions: Region = new Map();
  const consider = (candidate: HexCell) => {
    const key = cellKey(candidate);
    if (region.has(key) || additions.has(key)) return;
    const inside = neighborsOf(candidate).filter((next) => region.has(cellKey(next))).length;
    if (inside >= fillNeighbors) additions.set(key, candidate);
  };
  for (const cell of region.values()) neighborsOf(cell).forEach(consider);
  return additions;
}

/** The cells joined to `first` by edges, `first` included; the keys found are added to `seen`. */
function pieceOf(region: Region, first: HexCell, seen: Set<string>): HexCell[] {
  const piece: HexCell[] = [first];
  seen.add(cellKey(first));
  for (let index = 0; index < piece.length; index++) {
    const cell = piece[index];
    const unseen = (cell ? neighborsOf(cell) : []).filter(
      (next) => !seen.has(cellKey(next)) && region.has(cellKey(next)),
    );
    for (const next of unseen) {
      seen.add(cellKey(next));
      piece.push(next);
    }
  }
  return piece;
}

/**
 * A set of cells with its small holes and notches filled and its tiny islands removed, so that the outline of the
 * region reads as an area and not as hexagons scattered over it. Filling only adds cells: a line drawn around the
 * result still encloses everything the region held.
 */
export function smoothHexRegion(
  cells: readonly HexCell[],
  { fillNeighbors = 4, passes = 3, minPiece = 3 }: SmoothHexOptions = {},
): HexCell[] {
  const region: Region = new Map(cells.map((cell) => [cellKey(cell), { q: cell.q, r: cell.r }]));
  for (let pass = 0; pass < passes; pass++) {
    const additions = cellsToFill(region, fillNeighbors);
    if (additions.size === 0) break;
    additions.forEach((cell, key) => region.set(key, cell));
  }
  const seen = new Set<string>();
  const pieces = [...region.values()].flatMap((cell) => (seen.has(cellKey(cell)) ? [] : [pieceOf(region, cell, seen)]));
  const largest = Math.max(0, ...pieces.map((piece) => piece.length));
  return pieces.filter((piece) => piece.length >= Math.min(minPiece, largest)).flat();
}
