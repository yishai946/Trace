import { fromFile } from 'geotiff';
import { latToY, lngToX, type GridSource } from './terrain.grid';

/** ESA WorldCover class codes. */
const TREE = 10;
const SHRUB = 20;
/** WorldCover pixels (10 m) per side of a pixel of the loss mask (30 m, the grid of Hansen's forest loss). */
const WC_PER_MASK = 3;

/**
 * Land cover with the trees that were lost since it was made turned into shrub, so a burnt or felled forest no longer
 * counts as woods. `lost` is 1 where trees were lost, on a grid `WC_PER_MASK` times coarser.
 */
export function withForestLoss(cover: GridSource, lost: GridSource): GridSource {
  return {
    pixel: cover.pixel,
    readWindow: async (x, y, width, height) => {
      const values = await cover.readWindow(x, y, width, height);
      const left = Math.floor(x / WC_PER_MASK);
      const top = Math.floor(y / WC_PER_MASK);
      const maskWidth = Math.floor((x + width - 1) / WC_PER_MASK) - left + 1;
      const mask = await lost.readWindow(left, top, maskWidth, Math.floor((y + height - 1) / WC_PER_MASK) - top + 1);
      for (let row = 0; row < height; row += 1) {
        for (let col = 0; col < width; col += 1) {
          const at = row * width + col;
          if (values[at] !== TREE) continue;
          const maskRow = Math.floor((y + row) / WC_PER_MASK) - top;
          if (mask[maskRow * maskWidth + Math.floor((x + col) / WC_PER_MASK) - left] === 1) values[at] = SHRUB;
        }
      }
      return values;
    },
  };
}

/** A local GeoTIFF in WGS84 as a source; pixels outside the file have no data. */
export async function fileSource(path: string): Promise<GridSource> {
  const image = await (await fromFile(path)).getImage();
  const [west = 0, north = 0] = image.getOrigin();
  const [pixel = 0] = image.getResolution();
  const originX = Math.round(lngToX(west, pixel));
  const originY = Math.round(latToY(north, pixel));
  return {
    pixel,
    readWindow: async (x, y, width, height) => {
      const out = new Float32Array(width * height).fill(Number.NaN);
      const left = Math.max(x - originX, 0);
      const top = Math.max(y - originY, 0);
      const right = Math.min(x - originX + width, image.getWidth());
      const bottom = Math.min(y - originY + height, image.getHeight());
      if (left >= right || top >= bottom) return out;
      const [band] = await image.readRasters({ window: [left, top, right, bottom], samples: [0] });
      if (!band || typeof band === 'number') return out;
      for (let row = top; row < bottom; row += 1) {
        for (let col = left; col < right; col += 1) {
          out[(row + originY - y) * width + col + originX - x] = band[(row - top) * (right - left) + col - left] ?? 0;
        }
      }
      return out;
    },
  };
}
