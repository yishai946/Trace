import { byCell, hexDistance, type SplitNode } from './graph';

/** A region while it grows from its seed. */
export interface GrowingRegion {
  seed: SplitNode;
  nodes: SplitNode[];
  cost: number;
  /** The free cells next to the region, so a step looks at its edge and not at every cell it holds. */
  frontier: Set<SplitNode>;
}

/** Which region holds each cell, by the cell's key. */
export type Owners = Map<string, GrowingRegion>;

/** True when `a` is the better cell to take next than `b`: nearer the seed, then more probable, then by key. */
function isBetter(seed: SplitNode, a: SplitNode, b: SplitNode): boolean {
  const distanceA = hexDistance(seed.cell, a.cell);
  const distanceB = hexDistance(seed.cell, b.cell);
  if (distanceA !== distanceB) return distanceA < distanceB;
  if (a.probability !== b.probability) return a.probability > b.probability;
  return byCell(a.cell, b.cell) < 0;
}

/** The free cell on the region's edge that fits under the cap, nearest the seed first so the region stays compact. */
function bestCandidate(region: GrowingRegion, owners: Owners, cap: number): SplitNode | null {
  let best: SplitNode | null = null;
  for (const next of region.frontier) {
    if (owners.has(next.key)) region.frontier.delete(next);
    else if (region.cost + next.cost <= cap && (best === null || isBetter(region.seed, next, best))) best = next;
  }
  return best;
}

/** Adds a cell to the region and puts its free neighbors on the edge. */
function take(region: GrowingRegion, node: SplitNode, owners: Owners): void {
  region.nodes.push(node);
  region.cost += node.cost;
  region.frontier.delete(node);
  owners.set(node.key, region);
  for (const next of node.neighbors) if (!owners.has(next.key)) region.frontier.add(next);
}

/** The open region with the least cost so far, the first one on a tie. */
function leastCost(open: ReadonlySet<GrowingRegion>): GrowingRegion | null {
  let least: GrowingRegion | null = null;
  for (const region of open) if (least === null || region.cost < least.cost) least = region;
  return least;
}

/**
 * Grows regions from the seeds together, always the one with the least cost so far, one cell at a time, until none can
 * take another cell without passing `cap`. `owners` is filled in place.
 */
export function growRegions(seeds: readonly SplitNode[], owners: Owners, cap: number): GrowingRegion[] {
  const regions = seeds.map((seed): GrowingRegion => ({ seed, nodes: [], cost: 0, frontier: new Set() }));
  for (const region of regions) owners.set(region.seed.key, region);
  for (const region of regions) take(region, region.seed, owners);
  const open = new Set(regions);
  for (let region = leastCost(open); region; region = leastCost(open)) {
    const next = bestCandidate(region, owners, cap);
    if (next) take(region, next, owners);
    else open.delete(region);
  }
  return regions;
}
