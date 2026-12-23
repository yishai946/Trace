const METERS_PER_DEGREE = (6_371_008.8 * Math.PI) / 180;

export interface ElevationWindow {
  /** Row-major elevations in meters, `NaN` where the source has no data. The first row is the northernmost. */
  values: Float32Array;
  width: number;
  height: number;
  /** Latitude of the top edge of the window. */
  topLat: number;
  /** Size of one pixel in degrees of longitude and of latitude. */
  pixelX: number;
  pixelY: number;
}

export interface SlopeGrid {
  /** Slope in degrees from the horizontal, 0 to 90. */
  values: Float32Array;
  width: number;
  height: number;
}

/**
 * Slope in degrees for every pixel that has all eight neighbours in the window, so the result is one pixel smaller on
 * each side. Horn's method (the one GDAL and ArcGIS use) with pixel sizes in meters taken at each row's latitude. A
 * neighbour without data takes the value of the center pixel; a center without data stays `NaN`.
 */
export function slopeGrid(window: ElevationWindow): SlopeGrid {
  const { values, width, height, topLat, pixelX, pixelY } = window;
  const outWidth = Math.max(width - 2, 0);
  const outHeight = Math.max(height - 2, 0);
  const out = new Float32Array(outWidth * outHeight);
  const dy = pixelY * METERS_PER_DEGREE;
  for (let row = 0; row < outHeight; row += 1) {
    const lat = topLat - (row + 1.5) * pixelY;
    const dx = pixelX * METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);
    for (let col = 0; col < outWidth; col += 1) {
      const at = (r: number, c: number) => values[(row + r) * width + col + c] ?? Number.NaN;
      const center = at(1, 1);
      const n = (r: number, c: number) => {
        const v = at(r, c);
        return Number.isNaN(v) ? center : v;
      };
      const east = n(0, 2) + 2 * n(1, 2) + n(2, 2);
      const west = n(0, 0) + 2 * n(1, 0) + n(2, 0);
      const north = n(0, 0) + 2 * n(0, 1) + n(0, 2);
      const south = n(2, 0) + 2 * n(2, 1) + n(2, 2);
      const rise = Math.hypot((east - west) / (8 * dx), (north - south) / (8 * dy));
      out[row * outWidth + col] = Number.isNaN(center) ? Number.NaN : (Math.atan(rise) * 180) / Math.PI;
    }
  }
  return { values: out, width: outWidth, height: outHeight };
}
