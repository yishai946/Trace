/** A source raster on a global grid in WGS84: pixel (0, 0) has its top-left corner at 180°W, 90°N. */
export interface GridSource {
  /** Size of one pixel in degrees. */
  pixel: number;
  /** The pixels of a window as row-major values; `NaN` where the source has no data (or no file at all). */
  readWindow(x: number, y: number, width: number, height: number): Promise<Float32Array>;
}

export interface Bbox {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** Israel with a margin for the Dead Sea and the Gulf of Eilat: the default area of the import. */
export const ISRAEL_BBOX: Bbox = { west: 34.2, south: 29.4, east: 35.95, north: 33.4 };

export const lngToX = (lng: number, pixel: number) => (lng + 180) / pixel;
export const latToY = (lat: number, pixel: number) => (90 - lat) / pixel;
export const xToLng = (x: number, pixel: number) => x * pixel - 180;
export const yToLat = (y: number, pixel: number) => 90 - y * pixel;

export interface TileReader {
  /** Reads a window in the tile's own pixels. */
  read(x: number, y: number, width: number, height: number): Promise<ArrayLike<number>>;
}

/**
 * A window of a grid that is stored as square files of `tilePx` pixels, assembled from every file it touches. A file
 * that does not exist (the sea has none in Copernicus) reads as no data.
 */
export async function readAcrossTiles(
  window: { x: number; y: number; width: number; height: number },
  tilePx: number,
  openTile: (tileX: number, tileY: number) => Promise<TileReader | null>,
): Promise<Float32Array> {
  const out = new Float32Array(window.width * window.height).fill(Number.NaN);
  const lastX = window.x + window.width - 1;
  const lastY = window.y + window.height - 1;
  for (let tileY = Math.floor(window.y / tilePx); tileY <= Math.floor(lastY / tilePx); tileY += 1) {
    for (let tileX = Math.floor(window.x / tilePx); tileX <= Math.floor(lastX / tilePx); tileX += 1) {
      const left = Math.max(window.x, tileX * tilePx);
      const top = Math.max(window.y, tileY * tilePx);
      const width = Math.min(lastX, (tileX + 1) * tilePx - 1) - left + 1;
      const height = Math.min(lastY, (tileY + 1) * tilePx - 1) - top + 1;
      const tile = await openTile(tileX, tileY);
      if (!tile) continue;
      const part = await tile.read(left - tileX * tilePx, top - tileY * tilePx, width, height);
      copyInto(out, window.width, { x: left - window.x, y: top - window.y, width, height }, part);
    }
  }
  return out;
}

function copyInto(
  out: Float32Array,
  outWidth: number,
  at: { x: number; y: number; width: number; height: number },
  part: ArrayLike<number>,
) {
  for (let row = 0; row < at.height; row += 1) {
    for (let col = 0; col < at.width; col += 1)
      out[(at.y + row) * outWidth + at.x + col] = part[row * at.width + col] ?? Number.NaN;
  }
}
