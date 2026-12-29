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
}

/** The terrain features of an area from Overpass; throws when every server fails (the caller retries later). */
export async function fetchOsmFeatures(box: GeoBbox, options: OverpassOptions = {}): Promise<OsmFeature[]> {
  const { fetch: fetcher = fetch, endpoints = OVERPASS_ENDPOINTS, timeoutMs = 150_000 } = options;
  const body = new URLSearchParams({ data: overpassQuery(box) });
  const failures: string[] = [];
  for (const endpoint of endpoints) {
    try {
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
    } catch (error) {
      failures.push(`${new URL(endpoint).host}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  throw new Error(`Overpass failed (${failures.join('; ')})`);
}
