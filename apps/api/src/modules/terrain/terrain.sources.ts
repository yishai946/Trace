import { fromUrl, type GeoTIFF } from 'geotiff';
import { readAcrossTiles, type GridSource, type TileReader } from './terrain.grid';

/**
 * Copernicus DEM GLO-30 (`Copernicus_DSM_COG_10`, 1 arc second, 1° files) on the public AWS bucket
 * `copernicus-dem-30m`, and ESA WorldCover 2021 v200 (10 m, 3° files) on `esa-worldcover`. Both are cloud optimized
 * GeoTIFFs, so a window is read with range requests and a whole file is never downloaded.
 * Licences: Copernicus DEM is free for any use with the attribution below; WorldCover is CC BY 4.0.
 */
export const TERRAIN_ATTRIBUTION = {
  dem: 'Contains modified Copernicus DEM GLO-30 data (© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved).',
  landCover:
    'ESA WorldCover 2021 v200 © ESA WorldCover project / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, CC BY 4.0.',
  forestLoss:
    'Tree cover loss: Hansen/UMD/Google/USGS/NASA Global Forest Change 2000–2025, and Impact Observatory 10 m annual land cover, both CC BY 4.0.',
};

const COPERNICUS_BASE = 'https://copernicus-dem-30m.s3.amazonaws.com';
const WORLDCOVER_BASE = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map';

const pad = (n: number, width: number) => String(Math.abs(n)).padStart(width, '0');
const latName = (lat: number) => `${lat < 0 ? 'S' : 'N'}${pad(lat, 2)}`;
const lngName = (lng: number, width: number) => `${lng < 0 ? 'W' : 'E'}${pad(lng, width)}`;

/** Address of the 1° Copernicus file whose south-west corner is (`lng`, `lat`). */
export function copernicusUrl(lng: number, lat: number): string {
  const name = `Copernicus_DSM_COG_10_${latName(lat)}_00_${lngName(lng, 3)}_00_DEM`;
  return `${COPERNICUS_BASE}/${name}/${name}.tif`;
}

/** Address of the 3° WorldCover file whose south-west corner is (`lng`, `lat`). */
export function worldCoverUrl(lng: number, lat: number): string {
  return `${WORLDCOVER_BASE}/ESA_WorldCover_10m_2021_v200_${latName(lat)}${lngName(lng, 3)}_Map.tif`;
}

/**
 * A window is read out of the file's internal blocks (1024 pixels square, megabytes each in the DEM), and neighbouring
 * windows share them. Without a cache every window downloads them again. A file keeps its last 256 to 512 blocks of
 * 64 KiB (16 to 32 MB). `fromUrl` passes these options on but its type lists only the request ones; `maxRanges: 0` is
 * the default.
 */
const BYTE_CACHE = { maxRanges: 0, blockSize: 64 * 1024, cacheSize: 256 };

export interface RasterSourceOptions {
  /**
   * Keep the downloaded blocks. The limit is per file and files are never dropped, so only for a source that lives as
   * long as one load: a long-lived one would grow with every new place it is asked about.
   */
  keepBlocks?: boolean;
}

/**
 * The files of a source, opened once. A missing file (HTTP 404, as for open sea in Copernicus) is remembered as `null`.
 * A file that failed to open or to read is dropped, so the next use opens it again: after a failed download geotiff's
 * block cache still asks for that block on its next request with nothing waiting for it, and a second failure there
 * would be an unhandled rejection.
 */
function fileOpener(
  addressOf: (lng: number, lat: number) => string,
  tileDegrees: number,
  { keepBlocks = false }: RasterSourceOptions,
) {
  const opened = new Map<string, Promise<TileReader | null>>();
  return (tileX: number, tileY: number): Promise<TileReader | null> => {
    const key = `${tileX},${tileY}`;
    let tile = opened.get(key);
    if (!tile) {
      // Tile (0, 0) has its top-left corner at 180°W, 90°N.
      const lng = tileX * tileDegrees - 180;
      const lat = 90 - (tileY + 1) * tileDegrees;
      tile = open(addressOf(lng, lat), keepBlocks, () => opened.delete(key));
      opened.set(key, tile);
    }
    return tile;
  };
}

async function open(url: string, keepBlocks: boolean, forget: () => void): Promise<TileReader | null> {
  let tiff: GeoTIFF;
  try {
    tiff = await fromUrl(url, keepBlocks ? BYTE_CACHE : undefined);
  } catch (error) {
    if (await isMissing(url)) return null;
    forget();
    throw error;
  }
  return {
    read: async (x, y, width, height) => {
      try {
        const result = await tiff.readRasters({ window: [x, y, x + width, y + height], samples: [0] });
        return (Array.isArray(result) ? result[0] : result) ?? [];
      } catch (error) {
        forget();
        throw error;
      }
    },
  };
}

/**
 * Whether the bucket has no such file. geotiff's error for a failed request does not carry the status (it says only
 * `Request failed`), so the bucket is asked again. An unanswered question is not "missing".
 */
async function isMissing(url: string): Promise<boolean> {
  try {
    const { status } = await fetch(url, { method: 'HEAD' });
    return status === 404 || status === 403;
  } catch {
    return false;
  }
}

export function copernicusDem(options: RasterSourceOptions = {}): GridSource {
  const pixel = 1 / 3600;
  const openTile = fileOpener(copernicusUrl, 1, options);
  return { pixel, readWindow: (x, y, width, height) => readAcrossTiles({ x, y, width, height }, 3600, openTile) };
}

export function worldCover(options: RasterSourceOptions = {}): GridSource {
  const pixel = 1 / 12000;
  const openTile = fileOpener(worldCoverUrl, 3, options);
  return { pixel, readWindow: (x, y, width, height) => readAcrossTiles({ x, y, width, height }, 36000, openTile) };
}
