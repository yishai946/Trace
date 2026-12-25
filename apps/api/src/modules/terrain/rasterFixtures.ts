/** A 128 by 128 pixel block of the terrain rasters (about 4 km at 35.0E, 32.0N) that the tests import with `importTerrain`. */
import type { GridSource } from './terrain.grid';

export const DEM_PIXEL = 1 / 3600;
const COVER_PIXEL = 1 / 12000;
export const METERS_PER_DEGREE = (6_371_008.8 * Math.PI) / 180;
/** The fixture: a 128 by 128 pixel block of the DEM (about 4 km) whose northwest corner is 35.0E, 32.0N. */
const X0 = 215 * 3600;
const Y0 = 58 * 3600;
export const bbox = { west: 35, south: 32 - 128 * DEM_PIXEL, east: 35 + 128 * DEM_PIXEL, north: 32 };

/** Ground rising 2 m per pixel to the east (a gentle slope) with a pit of -50 m, and nothing (sea) in the south-west corner. */
const elevationAt = (x: number, y: number) => {
  const col = x - X0;
  const row = y - Y0;
  if (col < 10 && row > 118) return Number.NaN;
  return 100 + 2 * col - (col === 64 && row === 64 ? 150 : 0);
};
/** Cover by quarter of the block: trees in the west half, built up in the east half, water in the south-east corner. */
const coverAt = (x: number, y: number) => {
  const col = x - X0 * (DEM_PIXEL / COVER_PIXEL);
  const row = y - Y0 * (DEM_PIXEL / COVER_PIXEL);
  if (col >= 192 && row >= 192) return 80;
  return col < 192 ? 10 : 50;
};

function gridSource(pixel: number, at: (x: number, y: number) => number): GridSource {
  return {
    pixel,
    readWindow: async (x, y, width, height) => {
      const out = new Float32Array(width * height);
      for (let r = 0; r < height; r += 1) for (let c = 0; c < width; c += 1) out[r * width + c] = at(x + c, y + r);
      return out;
    },
  };
}

export const sources = { dem: gridSource(DEM_PIXEL, elevationAt), landCover: gridSource(COVER_PIXEL, coverAt) };
export const pixelCenter = (col: number, row: number): [number, number] => [
  35 + (col + 0.5) * DEM_PIXEL,
  32 - (row + 0.5) * DEM_PIXEL,
];
