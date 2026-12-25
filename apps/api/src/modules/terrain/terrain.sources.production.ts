import { fetchOsmFeatures } from './terrain.overpass';
import type { TerrainSources } from './terrain.onDemand';
import { copernicusDem, worldCover } from './terrain.sources';

/** The public sources: Copernicus DEM and ESA WorldCover (cloud optimized GeoTIFF) and OpenStreetMap through Overpass. */
export function productionTerrainSources(): TerrainSources {
  return { raster: { dem: copernicusDem(), landCover: worldCover() }, osm: (box) => fetchOsmFeatures(box) };
}
