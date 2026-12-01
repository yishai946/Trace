import type { PolygonGeometry } from '@trace/schemas';

/** A polygon that fills only half of its bounds. */
export const triangle: PolygonGeometry = {
  type: 'Polygon',
  coordinates: [
    [
      [35.12, 31.77],
      [35.13, 31.77],
      [35.12, 31.78],
      [35.12, 31.77],
    ],
  ],
};
