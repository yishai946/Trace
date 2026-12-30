import { sidesOf, type Grid } from './grid';

/** One piece of ground between the lines, and what it holds. */
export interface Piece {
  probability: number;
  cost: number;
  /** 1 for built-up ground, 0 for the rest. */
  kind: number;
  /** How many pixels of the piece are inside the zone itself and not only the margin around it. */
  zone: number;
  /** The length of its outline, in pixel sides, the zone's edge and the edge of the raster included. */
  perimeter: number;
  /** How many pixels it has, and the sum of their positions: its middle is `sumX / pixels`. */
  pixels: number;
  sumX: number;
  sumY: number;
}

/** Two pieces side by side: how long their shared outline is, in pixel sides, and the highest rank of line between them. */
export interface Link {
  length: number;
  rank: number;
}

/** `links.get(a)?.get(b)` for a pair of pieces side by side. */
export type Links = Map<number, Map<number, Link>>;

export function addLink(links: Links, a: number, b: number, rank: number): void {
  for (const [from, to] of [
    [a, b],
    [b, a],
  ] as const) {
    const row = links.get(from) ?? new Map<number, Link>();
    const link = row.get(to) ?? { length: 0, rank: 0 };
    row.set(to, { length: link.length + 1, rank: Math.max(link.rank, rank) });
    links.set(from, row);
  }
}

/** Counts the sides of the pixel (x, y) that face another piece, and links the pieces that touch there. */
function linkSides(
  labels: Grid,
  ranks: Grid,
  [x, y]: [number, number],
  found: { links: Links; perimeter: Int32Array },
): void {
  const here = labels.get(x, y);
  for (const [nx, ny] of sidesOf(x, y)) {
    const other = labels.get(nx, ny);
    if (other === here) continue;
    found.perimeter[here] = (found.perimeter[here] ?? 0) + 1;
    if (other > here) addLink(found.links, here, other, Math.max(ranks.get(x, y), ranks.get(nx, ny)));
  }
}

/** The pieces touching each other, and how long their shared outline is. Piece 0 (no piece) is left out. */
export function linksOf(labels: Grid, ranks: Grid, perimeter: Int32Array): Links {
  const links: Links = new Map();
  for (let y = 0; y < labels.height; y++) {
    for (let x = 0; x < labels.width; x++) {
      if (labels.get(x, y) !== 0) linkSides(labels, ranks, [x, y], { links, perimeter });
    }
  }
  return links;
}

/** The probability, search time and kind of each piece (index 0 is unused), and which pieces touch. */
export function piecesOf(
  labels: Grid,
  count: number,
  inputs: { probability: Float64Array; cost: Float64Array; zone: Grid; kinds: Grid; lines: Grid },
): { pieces: Piece[]; links: Links } {
  const pieces: Piece[] = Array.from({ length: count + 1 }, () => ({
    probability: 0,
    cost: 0,
    kind: 0,
    zone: 0,
    perimeter: 0,
    pixels: 0,
    sumX: 0,
    sumY: 0,
  }));
  const perimeter = new Int32Array(count + 1);
  const links = linksOf(labels, inputs.lines, perimeter);
  for (let at = 0; at < labels.data.length; at++) {
    const piece = pieces[labels.data[at] ?? 0];
    if (!piece || labels.data[at] === 0) continue;
    piece.probability += inputs.probability[at] ?? 0;
    piece.cost += inputs.cost[at] ?? 0;
    piece.zone += inputs.zone.data[at] ?? 0;
    piece.kind = inputs.kinds.data[at] ?? 0;
    piece.pixels += 1;
    piece.sumX += at % labels.width;
    piece.sumY += Math.floor(at / labels.width);
  }
  pieces.forEach((piece, index) => (piece.perimeter = perimeter[index] ?? 0));
  return { pieces, links };
}
