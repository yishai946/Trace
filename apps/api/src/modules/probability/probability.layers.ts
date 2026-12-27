import {
  combineLayers,
  distanceModel,
  envelopeOf,
  limitedToReach,
  type CombineCell,
  type DistanceTuning,
} from '@trace/domain';
import type { LngLat } from '@trace/geo';
import type { selectDistanceTable } from '@trace/domain';
import { directionLayer, withDirection, type DirectionLayer, type Heading } from './probability.direction';

type Picked = NonNullable<ReturnType<typeof selectDistanceTable>>;

export interface DistanceLayersInput {
  origin: LngLat;
  centers: readonly LngLat[];
  cellRadiusMeters: number;
  /** The cells with the terrain weight each already carries. */
  cells: readonly CombineCell[];
  categoryId: string;
  picked: Picked;
  /** The second table of the transition zone (#884); null elsewhere. */
  alternate: Picked | null;
  heading: Heading | null;
  /** How far the person can have walked since the last known point (decision 132); null for no limit. */
  reachMeters?: number | null;
  tuning?: DistanceTuning;
}

export interface DistanceLayers {
  probabilities: number[];
  row: number;
  /** What the higher of two maps was scaled by to total 1 again; 1 with one map. */
  scale: number;
  /** The direction layer of each map; null with no direction or no book table for the category. */
  directions: { own: DirectionLayer | null; alternate: DirectionLayer | null };
  /** True when the reach cut the map: it was shorter than the range of the book's table. */
  limited: boolean;
}

/**
 * The distance layer of the book together with the terrain and the direction of travel (#944), for the commander's
 * ground and, in the transition zone, for the other climate too, joined by their envelope (#884). Each map uses the
 * direction table of its own climate.
 */
export function distanceLayers(input: DistanceLayersInput): DistanceLayers {
  const layerOf = (selected: Picked) => {
    const direction = input.heading
      ? directionLayer({
          origin: input.origin,
          centers: input.centers,
          cellRadiusMeters: input.cellRadiusMeters,
          heading: input.heading,
          categoryId: input.categoryId,
          climate: selected.table.climate,
        })
      : null;
    const full = distanceModel(input.categoryId, selected.selector, input.tuning);
    const model = input.reachMeters == null ? full : limitedToReach(full, input.reachMeters);
    return { direction, limited: model !== full, ...combineLayers(withDirection(input.cells, direction), model) };
  };
  const own = layerOf(input.picked);
  const second = input.alternate ? layerOf(input.alternate) : null;
  const directions = { own: own.direction, alternate: second?.direction ?? null };
  if (!second)
    return { probabilities: own.probabilities, row: own.rowProbability, scale: 1, directions, limited: own.limited };
  const envelope = envelopeOf(
    { probabilities: own.probabilities, row: own.rowProbability },
    { probabilities: second.probabilities, row: second.rowProbability },
  );
  return {
    probabilities: [...envelope.probabilities],
    row: envelope.row,
    scale: envelope.scale,
    directions,
    limited: own.limited || second.limited,
  };
}
