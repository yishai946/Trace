import { emptyMissionMapData } from './data';
import type { MapProvider } from './provider';
import { buildMapStyle, type TerrainOptions } from './style';

/**
 * Relief only: MapLibre Native has no client-side contour generation and 3D is an open decision (TECH_STACK.md).
 * The live map and the offline pack use the same options, so the pack holds every tile the map asks for.
 */
export const reliefTerrain: TerrainOptions = { hillshade: true, contours: false, terrain3d: false };

/**
 * The style an offline pack downloads. The pack is the same whichever theme the style was built for (day and night
 * use the same tiles, glyphs and sprites), and the mission overlays are drawn from data, not from tiles.
 */
export function offlinePackStyle(provider: MapProvider) {
  return buildMapStyle({ themeId: 'night', provider, terrain: reliefTerrain, data: emptyMissionMapData });
}
