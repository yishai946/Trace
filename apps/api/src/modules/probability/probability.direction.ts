import {
  directionWeight,
  dispersionModel,
  selectDispersionTable,
  type LpbDispersionTable,
  type PickedDispersion,
} from '@trace/domain';
import { bearingDegrees, distanceMeters, type LngLat } from '@trace/geo';

/** The direction the missing person is known to have gone in, from the last known point (#944, #945). */
export interface Heading {
  /** What gave it: the compass point the commander chose, or the line to a known destination (our own derivation). */
  source: 'travel_direction' | 'destination';
  /** Degrees clockwise from north. */
  bearingDegrees: number;
}

/** What one climate's map took from the direction: the book table it used and the multiplier of every cell. */
export interface DirectionLayer {
  table: LpbDispersionTable;
  selection: PickedDispersion['selection'];
  weights: number[];
}

/** How far a bearing is from the heading, 0 to 180 degrees, whichever side it lies on. */
function offsetDegrees(bearing: number, heading: number): number {
  return Math.abs(((((bearing - heading) % 360) + 540) % 360) - 180);
}

/**
 * The direction multiplier of each cell (#944): the book's dispersion angle of the category, for the climate of the
 * map, shared out over the angle between each cell and the direction of travel. Null when the book has no table for the
 * category, so the direction changes nothing. A cell no wider than the distance to its middle spans the whole circle
 * as seen from the last known point and so weighs 1; farther cells are judged over the angle they cover.
 */
export function directionLayer(input: {
  origin: LngLat;
  centers: readonly LngLat[];
  cellRadiusMeters: number;
  heading: Heading;
  categoryId: string;
  climate: string | null;
}): DirectionLayer | null {
  const picked = selectDispersionTable(input.categoryId, input.climate);
  if (!picked) return null;
  const model = dispersionModel(picked.table);
  const weights = input.centers.map((center) => {
    const meters = distanceMeters(input.origin, center);
    if (meters <= input.cellRadiusMeters) return 1;
    const halfWidth = (Math.asin(Math.min(1, input.cellRadiusMeters / meters)) * 180) / Math.PI;
    return directionWeight(
      model,
      offsetDegrees(bearingDegrees(input.origin, center), input.heading.bearingDegrees),
      halfWidth,
    );
  });
  return { table: picked.table, selection: picked.selection, weights };
}

/** The cells with each weight multiplied by the direction's; the cells as they were when there is no direction layer. */
export function withDirection<Cell extends { weight: number }>(
  cells: readonly Cell[],
  layer: DirectionLayer | null,
): Cell[] {
  return layer
    ? cells.map((cell, index) => ({ ...cell, weight: cell.weight * (layer.weights[index] ?? 1) }))
    : [...cells];
}

/** A stable text for a heading, to tell whether the direction changed between two maps. */
export function headingKey(heading: Pick<Heading, 'source' | 'bearingDegrees'> | null): string {
  return heading ? `${heading.source}:${heading.bearingDegrees.toFixed(1)}` : 'no-heading';
}
