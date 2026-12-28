import { hexDistance, type SplitNode } from './graph';

/** A region while it grows from its seed. */
export interface GrowingRegion {
  seed: SplitNode;
  nodes: SplitNode[];
  cost: number;
}

/** Which region holds each cell, by the cell's key. */
export type Owners = Map<string, GrowingRegion>;

/** True when `a` is the better cell to take next than `b`: nearer the seed, then more probable, then by key. */
function isBetter(seed: SplitNode, a: SplitNode, b: SplitNode): boolean {
  const distanceA = hexDistance(seed.cell, a.cell);
  const distanceB = hexDistance(seed.cell, b.cell);
  if (distanceA !== distanceB) return distanceA < distanceB;
  if (a.probability !== b.probability) return a.probability > b.probability;
  return a.key < b.key;
}

/** The free cell that touches the region and fits under the cap, nearest the seed first so the region stays compact. */
function bestCandidate(region: GrowingRegion, owners: Owners, cap: number): SplitNode | null {
  let best: SplitNode | null = null;
  for (const node of region.nodes) {
    for (const next of node.neighbors) {
      if (owners.has(next.key) || region.cost + next.cost > cap) continue;
      if (best === null || isBetter(region.seed, next, best)) best = next;
    }
  }
  return best;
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
  const regions = seeds.map((seed): GrowingRegion => ({ seed, nodes: [seed], cost: seed.cost }));
  for (const region of regions) owners.set(region.seed.key, region);
  const open = new Set(regions);
  for (let region = leastCost(open); region; region = leastCost(open)) {
    const next = bestCandidate(region, owners, cap);
    if (!next) {
      open.delete(region);
      continue;
    }
    region.nodes.push(next);
    region.cost += next.cost;
    owners.set(next.key, region);
  }
  return regions;
}
