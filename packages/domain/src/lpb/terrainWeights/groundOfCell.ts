import { TERRAIN_PARAMETERS } from './parameters';
import type { CellFeatures, CellGround, PlaceClass } from './types';

const LINEAR_FEATURES: readonly { layer: 'building' | 'road' | 'trail' | 'waterway'; ground: PlaceClass }[] = [
  { layer: 'building', ground: 'structure' },
  { layer: 'road', ground: 'road' },
  { layer: 'trail', ground: 'linear' },
  { layer: 'waterway', ground: 'drainage' },
];

/**
 * The place class of a cell from the mapped features around its middle. A cell in the sea or inside a water body is
 * `blocked`; one within `nearMeters` of a shore is `water`; otherwise the nearest of building, road, trail and stream
 * within that distance; otherwise `ground`. A cell with no terrain data at all is `unknown`.
 */
export function groundOfCell({ distances, inSea }: CellFeatures): CellGround {
  if (inSea === true) return 'blocked';
  if (!distances || Object.values(distances).every((meters) => meters === null)) return 'unknown';
  if (distances.water === 0) return 'blocked';
  const candidates: { ground: CellGround; meters: number | null }[] = [
    ...LINEAR_FEATURES.map(({ layer, ground }) => ({ ground, meters: distances[layer] })),
    { ground: 'water', meters: distances.water },
    { ground: 'water', meters: distances.coastline },
  ];
  let nearest: CellGround = 'ground';
  let nearestMeters: number = TERRAIN_PARAMETERS.nearMeters;
  for (const { ground, meters } of candidates) {
    if (meters !== null && meters <= nearestMeters) {
      nearest = ground;
      nearestMeters = meters;
    }
  }
  return nearest;
}
