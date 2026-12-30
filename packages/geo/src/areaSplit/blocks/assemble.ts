import type { Link, Links, Piece } from './pieces';

/** A set of pieces that make one search area. */
export interface Region {
  pieces: number[];
  cost: number;
  probability: number;
}

/** A region's size and middle while it grows. */
interface Body {
  pixels: number;
  sumX: number;
  sumY: number;
}

const COMPACT_WEIGHT = 0.25;
/** A region left below this part of `floor` after joining is dropped. */
const SLIVER = 0.4;

/** How far a piece's middle lies from the middle of the region, in radii of a circle as big as the region: 0 for a piece in the middle. */
function spread(piece: Piece, body: Body): number {
  const pixels = body.pixels + piece.pixels;
  const [mx, my] = [body.sumX / Math.max(1, body.pixels), body.sumY / Math.max(1, body.pixels)];
  const [px, py] = [piece.sumX / Math.max(1, piece.pixels), piece.sumY / Math.max(1, piece.pixels)];
  return Math.hypot(px - mx, py - my) / Math.sqrt(Math.max(1, pixels) / Math.PI);
}

export interface Assembly {
  /** The most search time one area should hold. */
  cap: number;
  /** An area below this is joined to a neighbor. */
  floor: number;
  /** The most areas wanted; more are joined, smallest first. */
  limit: number;
}

/** A motorway or a river is never crossed. */
const HARD_RANK = 3;
/** A main road or a stream is crossed only when that is the way to a neighbor, so its length counts for less. */
const SOFT_RANK = 2;
const SOFT_WEIGHT = 0.3;

/** How much of a shared outline counts as lying against a neighbor: none across a hard line, little across a soft one. */
const reach = ({ length, rank }: Link): number =>
  rank >= HARD_RANK ? 0 : rank === SOFT_RANK ? length * SOFT_WEIGHT : length;

const sharedWith = (links: Links, piece: number, others: ReadonlySet<number>): number => {
  let sum = 0;
  for (const [other, link] of links.get(piece) ?? []) if (others.has(other)) sum += reach(link);
  return sum;
};

/** How well a piece fits the region: how much of its outline lies against it, a little more for the same kind of ground. */
function fit(piece: Piece, shared: number, region: { kind: number }): number {
  return shared / Math.max(1, piece.perimeter) + (piece.kind === region.kind ? 0.5 : 0);
}

/** What growing a region needs to know about the pieces. */
interface Ground {
  pieces: readonly Piece[];
  links: Links;
  /** The pieces no region has taken yet. */
  open: Set<number>;
  cap: number;
}

/** The piece to add next to a region: the neighbor that fits best and that is not too much for the cap. */
function nextPiece(region: Region, inside: ReadonlySet<number>, body: Body, ground: Ground): number | null {
  const { pieces, links, open, cap } = ground;
  const kind = { kind: pieces[region.pieces[0] ?? 0]?.kind ?? 0 };
  const candidates = new Set([...inside].flatMap((piece) => [...(links.get(piece)?.keys() ?? [])]));
  let best: { piece: number; score: number } | null = null;
  for (const piece of [...candidates].sort((a, b) => a - b)) {
    const own = pieces[piece];
    const shared = sharedWith(links, piece, inside);
    if (!own || !open.has(piece) || region.cost + own.cost > cap || shared <= 0) continue;
    const score = fit(own, shared, kind) - COMPACT_WEIGHT * spread(own, body) + own.probability * 1e-9;
    if (!best || score > best.score) best = { piece, score };
  }
  return best?.piece ?? null;
}

/** Puts a piece into a region: its search time, its probability, and its place in the region's middle. */
function take(piece: Piece | undefined, region: Region, body: Body): void {
  if (!piece) return;
  body.pixels += piece.pixels;
  body.sumX += piece.sumX;
  body.sumY += piece.sumY;
  region.cost += piece.cost;
  region.probability += piece.probability;
}

/** Grows one region from `seed` by the neighbor that fits best, as long as it stays under `cap`. */
function growFrom(seed: number, ground: Ground): Region {
  const region: Region = { pieces: [seed], cost: 0, probability: 0 };
  const body: Body = { pixels: 0, sumX: 0, sumY: 0 };
  const inside = new Set([seed]);
  take(ground.pieces[seed], region, body);
  ground.open.delete(seed);
  for (
    let next = nextPiece(region, inside, body, ground);
    next !== null;
    next = nextPiece(region, inside, body, ground)
  ) {
    inside.add(next);
    ground.open.delete(next);
    region.pieces.push(next);
    take(ground.pieces[next], region, body);
  }
  return region;
}

/** The regions that touch `region` and how long their outlines share. */
function neighborsOf(region: Region, regions: readonly Region[], links: Links): Map<Region, number> {
  const own = new Set(region.pieces);
  const found = new Map<Region, number>();
  for (const other of regions) {
    if (other === region) continue;
    const length = region.pieces.reduce((sum, piece) => {
      const row = links.get(piece);
      const link = (p: number) => (own.has(p) ? 0 : reach(row?.get(p) ?? { length: 0, rank: 0 }));
      return sum + other.pieces.reduce((inner, p) => inner + link(p), 0);
    }, 0);
    if (length > 0) found.set(other, length);
  }
  return found;
}

/** Joins each region below `floor` to a neighbor, the smallest first, then the smallest while there are more than `limit`. */
function absorb(regions: Region[], links: Links, { cap, floor, limit }: Assembly): Region[] {
  const alive = [...regions];
  const stuck = new Set<Region>();
  for (;;) {
    const small = alive.filter((region) => !stuck.has(region)).sort((a, b) => a.cost - b.cost)[0];
    if (!small || (small.cost >= floor && alive.length <= limit)) return alive;
    const touching = [...neighborsOf(small, alive, links)].sort((a, b) => b[1] - a[1] || a[0].cost - b[0].cost);
    const target = touching.find(([other]) => other.cost + small.cost <= cap)?.[0] ?? touching[0]?.[0];
    if (!target) {
      // Cut off from every other region: it stays as it is.
      stuck.add(small);
      continue;
    }
    target.pieces.push(...small.pieces);
    target.cost += small.cost;
    target.probability += small.probability;
    alive.splice(alive.indexOf(small), 1);
  }
}

/**
 * Joins the pieces into regions of about `cap` search time, each made of pieces that touch: the most probable piece
 * left is the seed, and the region grows over the neighbor that lies most against it. Small leftovers are joined to a
 * neighbor.
 */
export function assemble(pieces: readonly Piece[], links: Links, options: Assembly): Region[] {
  const open = new Set(pieces.flatMap((piece, index) => (index > 0 && piece.zone > 0 ? [index] : [])));
  const order = [...open].sort((a, b) => (pieces[b]?.probability ?? 0) - (pieces[a]?.probability ?? 0) || a - b);
  const regions: Region[] = [];
  const ground: Ground = { pieces, links, open, cap: options.cap };
  for (const seed of order) if (open.has(seed)) regions.push(growFrom(seed, ground));
  // What is left cut off by hard lines and far too small for a team (a strip between a road and a river) is no area.
  return absorb(regions, links, options).filter((region) => region.cost >= options.floor * SLIVER);
}
