import type { Polygon } from '@trace/geo';

/**
 * The area as the editor reports it (its outer border only) with the holes of the saved one put back: only the outer
 * border is reshaped, the holes (the inner level of a ring) stay as they were.
 */
export function keepHoles(changed: Polygon, original: Polygon): Polygon {
  return { type: 'Polygon', coordinates: [...changed.coordinates.slice(0, 1), ...original.coordinates.slice(1)] };
}
