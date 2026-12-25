import { TERRAIN_PARAMETERS, type TerrainParameters } from './parameters';
import type { CellFeatures, CellGround, FeatureDistances, LandCoverClass, LandGround } from './types';

const LINEAR_FEATURES: readonly { layer: 'building' | 'road' | 'trail' | 'waterway'; ground: LandGround }[] = [
  { layer: 'building', ground: 'structure' },
  { layer: 'road', ground: 'road' },
  { layer: 'trail', ground: 'linear' },
  { layer: 'waterway', ground: 'drainage' },
];

const GROUND_OF_COVER: Partial<Record<LandCoverClass, LandGround>> = {
  tree: 'woods',
  shrub: 'shrub',
  grass: 'field',
  crop: 'field',
  built: 'structure',
  bare: 'rock',
};

const groundOfLandCover = (landCover: LandCoverClass | null): LandGround | null =>
  landCover === null ? null : (GROUND_OF_COVER[landCover] ?? 'ground');

/** The nearest mapped feature within `nearMeters` of the middle of the cell, as a ground; null when none is near. */
function nearFeatureGround(distances: FeatureDistances, nearMeters: number): LandGround | null {
  const candidates: { ground: LandGround; meters: number | null }[] = [
    ...LINEAR_FEATURES.map(({ layer, ground }) => ({ ground, meters: distances[layer] })),
    { ground: 'water', meters: distances.water },
    { ground: 'water', meters: distances.coastline },
  ];
  let nearest: LandGround | null = null;
  let nearestMeters = nearMeters;
  for (const { ground, meters } of candidates) {
    if (meters !== null && meters <= nearestMeters) {
      nearest = ground;
      nearestMeters = meters;
    }
  }
  return nearest;
}

/**
 * The ground of a cell. A cell in the sea or inside a water body (OpenStreetMap, or water in the land cover) is
 * `blocked`. Otherwise the nearest of shore, building, road, trail and stream within `nearMeters` of its middle names
 * it; otherwise its land cover does (trees are woods, shrubs, grass and crops are field, bare land is rock); otherwise
 * it is plain `ground`. A cell with no terrain data at all is `unknown`.
 */
export function groundOfCell(
  { distances, inSea, landCover }: CellFeatures,
  parameters: Pick<TerrainParameters, 'nearMeters'> = TERRAIN_PARAMETERS,
): CellGround {
  if (inSea === true || landCover === 'water' || distances?.water === 0) return 'blocked';
  const mapped = distances !== null && Object.values(distances).some((meters) => meters !== null);
  const fromCover = groundOfLandCover(landCover);
  if (!distances || !mapped) return fromCover ?? 'unknown';
  return nearFeatureGround(distances, parameters.nearMeters) ?? fromCover ?? 'ground';
}
