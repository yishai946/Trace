/** The pixel types the terrain layers use, with PostGIS's code for each (`rt_pixtype`) and the bytes of one pixel. */
const PIXEL_TYPES = {
  '8BUI': { code: 4, bytes: 1 },
  '16BSI': { code: 5, bytes: 2 },
  '32BF': { code: 10, bytes: 4 },
} as const;

export type PixelType = keyof typeof PIXEL_TYPES;

export interface RasterTile {
  pixelType: PixelType;
  /** Row-major values, the first row northernmost. A `NaN` or the nodata value itself is stored as `nodata`. */
  values: Float32Array | Uint8Array | number[];
  width: number;
  height: number;
  /** Longitude of the left edge and latitude of the top edge, in WGS84 degrees. */
  west: number;
  north: number;
  /** Size of one pixel in degrees (both positive; the raster's y scale is stored negative, as PostGIS expects). */
  pixelX: number;
  pixelY: number;
  nodata: number;
}

const SRID_WGS84 = 4326;

/**
 * The hex WKB of a one-band raster in WGS84, which PostGIS reads with a plain `'…'::raster` cast. Written here because
 * the other way in (`raster2pgsql`) needs GDAL on the machine that imports. Layout: PostGIS `rt_raster_to_wkb`.
 */
export function rasterToHexWkb(tile: RasterTile): string {
  const { code, bytes } = PIXEL_TYPES[tile.pixelType];
  const header = 1 + 2 + 2 + 6 * 8 + 4 + 2 + 2;
  const buffer = Buffer.alloc(header + 1 + bytes + tile.width * tile.height * bytes);
  let at = 0;
  at = buffer.writeUInt8(1, at); // little endian
  at = buffer.writeUInt16LE(0, at); // version
  at = buffer.writeUInt16LE(1, at); // bands
  for (const value of [tile.pixelX, -tile.pixelY, tile.west, tile.north, 0, 0]) at = buffer.writeDoubleLE(value, at);
  at = buffer.writeInt32LE(SRID_WGS84, at);
  at = buffer.writeUInt16LE(tile.width, at);
  at = buffer.writeUInt16LE(tile.height, at);
  at = buffer.writeUInt8(code | 0x40, at); // 0x40: the band has a nodata value
  at = writePixel(buffer, tile.pixelType, tile.nodata, at);
  for (let i = 0; i < tile.width * tile.height; i += 1) {
    const value = tile.values[i] ?? Number.NaN;
    at = writePixel(buffer, tile.pixelType, Number.isNaN(value) ? tile.nodata : value, at);
  }
  return buffer.toString('hex');
}

function writePixel(buffer: Buffer, type: PixelType, value: number, at: number): number {
  if (type === '8BUI') return buffer.writeUInt8(Math.min(Math.max(Math.round(value), 0), 255), at);
  if (type === '16BSI') return buffer.writeInt16LE(Math.min(Math.max(Math.round(value), -32768), 32767), at);
  return buffer.writeFloatLE(value, at);
}

const isPixelType = (name: string): name is PixelType => name in PIXEL_TYPES;
const PIXEL_TYPE_NAMES = Object.keys(PIXEL_TYPES).filter(isPixelType);

/** Reads a raster written by `rasterToHexWkb` or returned by `ST_AsBinary(raster)`: one band, little endian, no skew. */
export function rasterFromWkb(wkb: Uint8Array): RasterTile {
  const view = new DataView(wkb.buffer, wkb.byteOffset, wkb.byteLength);
  if (view.getUint8(0) !== 1 || view.getUint16(3, true) !== 1)
    throw new Error('Unsupported raster: expected one little-endian band');
  const pixelX = view.getFloat64(5, true);
  const pixelY = -view.getFloat64(13, true);
  const west = view.getFloat64(21, true);
  const north = view.getFloat64(29, true);
  const width = view.getUint16(57, true);
  const height = view.getUint16(59, true);
  const pixelType = PIXEL_TYPE_NAMES.find((name) => PIXEL_TYPES[name].code === (view.getUint8(61) & 0x0f));
  if (!pixelType) throw new Error('Unsupported raster pixel type');
  const { bytes } = PIXEL_TYPES[pixelType];
  const read = (at: number) =>
    pixelType === '8BUI'
      ? view.getUint8(at)
      : pixelType === '16BSI'
        ? view.getInt16(at, true)
        : view.getFloat32(at, true);
  const values = new Float32Array(width * height);
  for (let i = 0; i < values.length; i += 1) values[i] = read(62 + bytes + i * bytes);
  return { pixelType, values, width, height, west, north, pixelX, pixelY, nodata: read(62) };
}

/** The value of the pixel that holds a point, or `null` outside the tile or where the pixel has no data. */
export function sampleRaster(tile: RasterTile, lng: number, lat: number): number | null {
  const col = Math.floor((lng - tile.west) / tile.pixelX);
  const row = Math.floor((tile.north - lat) / tile.pixelY);
  if (col < 0 || row < 0 || col >= tile.width || row >= tile.height) return null;
  const value = tile.values[row * tile.width + col];
  return value === undefined || value === tile.nodata || Number.isNaN(value) ? null : value;
}
