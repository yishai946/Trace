import { samplesOf } from '../probability/features';
import type { LngLat } from '@trace/geo';

/** The middle of a cell and six points around it, as the `[lon, lat]` pairs the terrain layers are read at. */
export function cellSamplePoints(center: LngLat, cellRadiusMeters: number): [number, number][] {
  return samplesOf({ lon: center[0], lat: center[1] }, cellRadiusMeters).map(({ lon, lat }): [number, number] => [
    lon,
    lat,
  ]);
}
