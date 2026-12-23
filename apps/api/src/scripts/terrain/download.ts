import { createWriteStream } from 'node:fs';
import { mkdir, rename, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

/** Geofabrik's daily extract of Israel and the Palestinian territories (about 150 MB). */
export const ISRAEL_PBF_URL = 'https://download.geofabrik.de/asia/israel-and-palestine-latest.osm.pbf';

/**
 * Downloads `url` to `file` unless it is already there. `refresh` downloads again, for an update. The file is written
 * under a temporary name first, so an interrupted download is never mistaken for a finished one.
 */
export async function downloadPbf(url: string, file: string, refresh: boolean): Promise<void> {
  if (
    !refresh &&
    (await stat(file).then(
      () => true,
      () => false,
    ))
  )
    return;
  await mkdir(path.dirname(file), { recursive: true });
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`Downloading ${url} failed: HTTP ${response.status}.`);
  const partial = `${file}.part`;
  await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
  await rename(partial, file);
}
