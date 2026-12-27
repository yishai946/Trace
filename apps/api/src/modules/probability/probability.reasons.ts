import type { PROBABILITY_CHANGE_REASONS, ProbabilityBasis } from '@trace/schemas';

type Reason = (typeof PROBABILITY_CHANGE_REASONS)[number];

const cluesKey = (basis: ProbabilityBasis): string =>
  basis.clues
    .map((clue) => `${clue.sightingId}@${clue.position.join(',')}`)
    .sort()
    .join(';');

/**
 * What changed between the map before and the one just calculated, for the Timeline (#599): the LKP, the profile
 * (category, terrain type or direction), the clues the commander included, or the terrain data that arrived. Empty for the first
 * map, which has nothing to compare with.
 */
export function changeReasons(previous: ProbabilityBasis | null, next: ProbabilityBasis): Reason[] {
  if (!previous) return [];
  const reasons: Reason[] = [];
  if (
    previous.lkp.observedAt !== next.lkp.observedAt ||
    previous.lkp.position.join(',') !== next.lkp.position.join(',')
  ) {
    reasons.push('lkp_changed');
  }
  const directionKey = (basis: ProbabilityBasis) =>
    basis.direction ? `${basis.direction.source}:${basis.direction.bearingDegrees.toFixed(1)}` : '';
  if (
    previous.category !== next.category ||
    previous.terrainType !== next.terrainType ||
    directionKey(previous) !== directionKey(next)
  ) {
    reasons.push('profile_changed');
  }
  if (cluesKey(previous) !== cluesKey(next)) reasons.push('clues_changed');
  if (previous.terrain.status === 'missing' && next.terrain.status === 'ready') reasons.push('terrain_ready');
  return reasons;
}
