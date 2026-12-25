import { slopeGrid } from '@trace/geo';
import { latToY, lngToX, xToLng, yToLat, type Bbox, type GridSource } from './terrain.grid';
import type { RasterTile } from './terrain.raster';
import type { TERRAIN_LAYERS } from '../../db/schema';

export interface BuiltTile {
  layer: (typeof TERRAIN_LAYERS)[number];
  /** The block of the grid the tile covers, `<column>_<row>` in blocks, so a second import replaces the same tiles. */
  tileKey: string;
  tile: RasterTile;
}

/** Says whether a tile of a layer, by its key, is already stored and need not be read again. */
export type SkipTile = (layer: BuiltTile['layer'], tileKey: string) => boolean;

/** Pixels per side of a tile: a tile is a few tens of KB, small enough to read one point fast. */
export const DEFAULT_BLOCK_SIZE = 128;
const ELEVATION_NODATA = -32768;
const SLOPE_NODATA = 255;
const LAND_COVER_NODATA = 0;

interface Block {
  column: number;
  row: number;
}

function* blocksOf(bbox: Bbox, pixel: number, blockSize: number): Generator<Block> {
  const firstColumn = Math.floor(lngToX(bbox.west, pixel) / blockSize);
  const lastColumn = Math.ceil(lngToX(bbox.east, pixel) / blockSize) - 1;
  const firstRow = Math.floor(latToY(bbox.north, pixel) / blockSize);
  const lastRow = Math.ceil(latToY(bbox.south, pixel) / blockSize) - 1;
  for (let row = firstRow; row <= lastRow; row += 1)
    for (let column = firstColumn; column <= lastColumn; column += 1) yield { column, row };
}

const hasData = (values: ArrayLike<number>, nodata: (v: number) => boolean) =>
  Array.prototype.some.call(values, (v: number) => !nodata(v));

/**
 * The elevation and slope tiles of an area, block by block. Each block is read with one extra pixel around it so the
 * slope at its edge sees the real neighbours instead of a cut. Blocks without any data (open sea) give no tile.
 */
export async function* elevationTiles(
  dem: GridSource,
  bbox: Bbox,
  blockSize = DEFAULT_BLOCK_SIZE,
  skip?: SkipTile,
): AsyncGenerator<BuiltTile> {
  const pixel = dem.pixel;
  for (const { column, row } of blocksOf(bbox, pixel, blockSize)) {
    if (skip?.('elevation', `${column}_${row}`)) continue;
    const x = column * blockSize;
    const y = row * blockSize;
    const padded = await dem.readWindow(x - 1, y - 1, blockSize + 2, blockSize + 2);
    const elevation = new Float32Array(blockSize * blockSize);
    for (let r = 0; r < blockSize; r += 1)
      for (let c = 0; c < blockSize; c += 1)
        elevation[r * blockSize + c] = padded[(r + 1) * (blockSize + 2) + c + 1] ?? Number.NaN;
    if (!hasData(elevation, Number.isNaN)) continue;
    const slope = slopeGrid({
      values: padded,
      width: blockSize + 2,
      height: blockSize + 2,
      topLat: yToLat(y - 1, pixel),
      pixelX: pixel,
      pixelY: pixel,
    });
    const shape = {
      width: blockSize,
      height: blockSize,
      west: xToLng(x, pixel),
      north: yToLat(y, pixel),
      pixelX: pixel,
      pixelY: pixel,
    };
    const tileKey = `${column}_${row}`;
    yield {
      layer: 'elevation',
      tileKey,
      tile: { ...shape, pixelType: '16BSI', values: elevation, nodata: ELEVATION_NODATA },
    };
    yield {
      layer: 'slope',
      tileKey,
      tile: { ...shape, pixelType: '8BUI', values: slope.values, nodata: SLOPE_NODATA },
    };
  }
}

export interface LandCoverOptions {
  /** Pixels per side of a tile of the coarser grid. */
  blockSize?: number;
  /** Tiles to leave out because they are already stored. */
  skip?: SkipTile;
  /** How many source pixels become one: the 10 m WorldCover grid is kept at 30 m with 3, which keeps the tables small. */
  step?: number;
}

/** The most common class among a `step` by `step` group of pixels, ignoring no data; 0 when the group has none. */
function majority(
  source: { values: Float32Array; width: number },
  at: { left: number; top: number },
  step: number,
): number {
  const counts = new Map<number, number>();
  let best = LAND_COVER_NODATA;
  let bestCount = 0;
  for (let r = 0; r < step; r += 1) {
    for (let c = 0; c < step; c += 1) {
      const value = source.values[(at.top + r) * source.width + at.left + c] ?? Number.NaN;
      if (Number.isNaN(value) || value === LAND_COVER_NODATA) continue;
      const count = (counts.get(value) ?? 0) + 1;
      counts.set(value, count);
      if (count > bestCount) {
        best = value;
        bestCount = count;
      }
    }
  }
  return best;
}

/** The land cover tiles of an area on a grid `step` times coarser than the source, by majority vote. */
export async function* landCoverTiles(
  landCover: GridSource,
  bbox: Bbox,
  options: LandCoverOptions = {},
): AsyncGenerator<BuiltTile> {
  const { blockSize = DEFAULT_BLOCK_SIZE, step = 3, skip } = options;
  const pixel = landCover.pixel * step;
  const side = blockSize * step;
  for (const { column, row } of blocksOf(bbox, pixel, blockSize)) {
    if (skip?.('land_cover', `${column}_${row}`)) continue;
    const source = await landCover.readWindow(column * side, row * side, side, side);
    const values = new Uint8Array(blockSize * blockSize);
    for (let r = 0; r < blockSize; r += 1)
      for (let c = 0; c < blockSize; c += 1)
        values[r * blockSize + c] = majority({ values: source, width: side }, { left: c * step, top: r * step }, step);
    if (!hasData(values, (v) => v === LAND_COVER_NODATA)) continue;
    const tile: RasterTile = {
      pixelType: '8BUI',
      values,
      width: blockSize,
      height: blockSize,
      west: xToLng(column * blockSize, pixel),
      north: yToLat(row * blockSize, pixel),
      pixelX: pixel,
      pixelY: pixel,
      nodata: LAND_COVER_NODATA,
    };
    yield { layer: 'land_cover', tileKey: `${column}_${row}`, tile };
  }
}
