import { ISRAEL_FIT_OF, TRANSITION_ZONE } from '@trace/domain';
import type { ProbabilityBasis } from '@trace/schemas';
import type { ComputedProbability } from './probability.compute';
import type { DirectionLayer } from './probability.direction';
import type { ProbabilityInputs } from './probability.inputs';

/** Bumped when a parameter of the calculation changes, so a version says which parameters made it. */
export const PARAMETERS_VERSION = 'v1-2026-12d';

type TerrainBasis = ProbabilityBasis['terrain'];

function terrainBasisOf(terrain: ComputedProbability['terrain']): TerrainBasis {
  if (!terrain) {
    return { status: 'missing', classes: {}, cases: null, origin: null, layers: { slope: false, landCover: false } };
  }
  const { weights, layers } = terrain;
  return {
    status: 'ready',
    classes: Object.fromEntries(
      Object.entries(weights.classes).map(([ground, weight]) => [
        ground,
        { multiplier: weight.multiplier, bookShare: weight.bookShare, localShare: weight.localShare },
      ]),
    ),
    cases: weights.cases,
    origin: weights.origin,
    layers,
  };
}

function tableBasisOf(
  table: ComputedProbability['table'],
): Omit<ProbabilityBasis['distance'], 'selection' | 'requested' | 'israelFit'> {
  return {
    climate: table.climate,
    terrain: table.terrain,
    subgroup: table.subgroup,
    cases: table.n,
    percentilesKm: [table.p25 ?? 0, table.p50 ?? 0, table.p75 ?? 0, table.p95 ?? 0],
    source: table.source,
  };
}

function transitionBasisOf(computed: ComputedProbability): ProbabilityBasis['transition'] {
  if (!computed.transition) return null;
  return {
    alternate: tableBasisOf(computed.transition.alternate),
    scale: computed.transition.scale,
    zone: { origin: TRANSITION_ZONE.origin, reason: TRANSITION_ZONE.reason },
  };
}

function dispersionBasisOf(layer: DirectionLayer): NonNullable<NonNullable<ProbabilityBasis['direction']>['table']> {
  const { table } = layer;
  return {
    climate: table.climate,
    cases: table.n,
    anglesDegrees: [table.p25 ?? 0, table.p50 ?? 0, table.p75 ?? 0, table.p95 ?? 0],
    source: table.source,
  };
}

function directionBasisOf(computed: ComputedProbability): ProbabilityBasis['direction'] {
  if (!computed.direction) return null;
  const { heading, own, alternate } = computed.direction;
  return {
    source: heading.source,
    bearingDegrees: heading.bearingDegrees,
    table: own ? dispersionBasisOf(own) : null,
    selection: own?.selection ?? null,
    alternate: alternate && alternate.table !== own?.table ? dispersionBasisOf(alternate) : null,
  };
}

function distanceBasisOf(computed: ComputedProbability): ProbabilityBasis['distance'] {
  const { table, selection, requested } = computed;
  return {
    ...tableBasisOf(table),
    selection,
    requested,
    israelFit: ISRAEL_FIT_OF[selection],
  };
}

function elapsedMinutesOf(inputs: ProbabilityInputs): number {
  const observed = inputs.lkp?.observedAt;
  return observed ? Math.max(0, Math.round((inputs.now.getTime() - observed.getTime()) / 60000)) : 0;
}

/** The snapshot stored with a map: what it was calculated from, for "what is this based on" (UC-C24). */
export function basisOf(inputs: ProbabilityInputs, computed: ComputedProbability): ProbabilityBasis {
  const [lng = 0, lat = 0] = inputs.lkp?.position ?? [];
  return {
    category: inputs.categoryId ?? '',
    terrainType: inputs.terrainType,
    lkp: { position: [lng, lat], observedAt: (inputs.lkp?.observedAt ?? new Date(0)).toISOString() },
    distance: distanceBasisOf(computed),
    transition: transitionBasisOf(computed),
    direction: directionBasisOf(computed),
    timeLimit: computed.timeLimit
      ? { ...computed.timeLimit, elapsedMinutes: elapsedMinutesOf(inputs), origin: 'estimate' as const }
      : null,
    terrain: terrainBasisOf(computed.terrain),
    clues: computed.clues.map((clue) => ({
      sightingId: clue.id,
      source: clue.source,
      position: clue.position,
      mass: clue.mass,
      spreadMeters: clue.spreadMeters,
      applied: clue.applied,
      origin: 'estimate' as const,
    })),
    parametersVersion: PARAMETERS_VERSION,
  };
}
