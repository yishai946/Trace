import type { GeoBbox } from '@trace/geo';
import { z } from 'zod';
import { OsmElementSchema, PLACE_KINDS, osmFeaturesOf, type OsmFeature } from './terrain.osm';

const Answer = z.object({ elements: z.array(OsmElementSchema).default([]), remark: z.string().optional() });

/** Public Overpass servers, tried in turn: one that is slow or down is skipped. */
export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const WATER = '"natural"~"^(water|bay)$"';
const RESERVOIR = '"landuse"="reservoir"';

/** The Overpass query for every feature the terrain tables keep inside `box`, with geometry. Mirrors `terrain.lua`. */
export function overpassQuery(box: GeoBbox, timeoutSeconds = 120): string {
  const area = `(${box.south},${box.west},${box.north},${box.east})`;
  const way = (filter: string) => `way[${filter}]${area};`;
  const relation = (filter: string) => `relation["type"="multipolygon"][${filter}]${area};`;
  return [
    `[out:json][timeout:${timeoutSeconds}];(`,
    way('"highway"'),
    way('"natural"="coastline"'),
    way('"waterway"~"^(stream|river|drain|canal|ditch|wadi)$"'),
    way(WATER),
    way(RESERVOIR),
    way('"building"'),
    relation(WATER),
    relation(RESERVOIR),
    relation('"building"'),
    `node["place"~"^(${PLACE_KINDS.join('|')})$"]${area};`,
    ');out geom;',
  ].join('');
}

export interface OverpassOptions {
  fetch?: typeof fetch;
  endpoints?: readonly string[];
  /** How long to wait for one server before trying the next. */
  timeoutMs?: number;
  /** The pauses before asking all the servers again; an empty list asks each server once. */
  retryDelaysMs?: readonly number[];
}

/**
 * A busy public server turns away a good part of the requests at once (504 within half a second) and takes the same one
 * a little later, so one refusal from every server is not yet a failure.
 */
const RETRY_DELAYS_MS = [5_000, 15_000, 30_000];
/** A round that took longer met a server that hangs: asking again would hold the load for many minutes. */
const SLOW_ROUND_MS = 60_000;

/** The reason of a failed request: `fetch` says only "fetch failed" and keeps the network error in `cause`. */
function reasonOf(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause: unknown = error.cause;
  if (!(cause instanceof Error)) return error.message;
  const code = 'code' in cause && typeof cause.code === 'string' ? cause.code : cause.message;
  return `${error.message} (${code})`;
}

/** The features of one server's answer to the query; throws when it has none to give. */
async function askServer(
  endpoint: string,
  body: URLSearchParams,
  fetcher: typeof fetch,
  timeoutMs: number,
): Promise<OsmFeature[]> {
  const response = await fetcher(endpoint, {
    method: 'POST',
    body,
    headers: { 'user-agent': 'trace-terrain/1.0' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const json = Answer.parse(await response.json());
  // Overpass answers 200 with a remark when it ran out of time or memory, and the elements are then incomplete.
  if (json.remark && /error|timed out|out of memory/i.test(json.remark)) throw new Error(json.remark);
  return osmFeaturesOf(json.elements);
}

/**
 * The terrain features of an area from Overpass. The servers are asked in turn, and all of them again after a pause;
 * throws with the last round's reasons when none of that works (the caller retries later).
 */
export async function fetchOsmFeatures(box: GeoBbox, options: OverpassOptions = {}): Promise<OsmFeature[]> {
  const { fetch: fetcher = fetch, endpoints = OVERPASS_ENDPOINTS, timeoutMs = 150_000 } = options;
  const { retryDelaysMs = RETRY_DELAYS_MS } = options;
  const body = new URLSearchParams({ data: overpassQuery(box) });
  let failures: string[] = [];
  for (const delay of [0, ...retryDelaysMs]) {
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
    failures = [];
    const started = Date.now();
    for (const endpoint of endpoints) {
      try {
        return await askServer(endpoint, body, fetcher, timeoutMs);
      } catch (error) {
        failures.push(`${new URL(endpoint).host}: ${reasonOf(error)}`);
      }
    }
    if (Date.now() - started > SLOW_ROUND_MS) break;
  }
  throw new Error(`Overpass failed (${failures.join('; ')})`);
}
