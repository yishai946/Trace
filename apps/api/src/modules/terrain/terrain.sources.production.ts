import { fetchOsmFeatures } from './terrain.overpass';
import type { TerrainSources } from './terrain.onDemand';
import { copernicusDem, worldCover, type RasterSourceOptions } from './terrain.sources';

/** The public sources: Copernicus DEM and ESA WorldCover (cloud optimized GeoTIFF) and OpenStreetMap through Overpass. */
export function productionTerrainSources(options: RasterSourceOptions = {}): TerrainSources {
  const raster = { dem: copernicusDem(options), landCover: worldCover(options) };
  return { raster, osm: (box) => fetchOsmFeatures(box) };
}
