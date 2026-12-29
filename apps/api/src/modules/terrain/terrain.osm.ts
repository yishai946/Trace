import { z } from 'zod';
import type { OsmLayer } from './terrain.tables';

/** One OpenStreetMap feature sorted into a terrain table, in the same way as `scripts/terrain/terrain.lua` does for a whole file. */
export interface OsmFeature {
  feature: OsmLayer;
  /** The node or way id; the negated relation id for a multipolygon relation (as osm2pgsql numbers areas). */
  osmId: number;
  kind: string | null;
  name: string | null;
  /** WGS84 WKT. A line for the line layers; for the area layers the linework of the outline, which PostGIS builds into a polygon. */
  wkt: string;
  /** Whether `wkt` is the outline of an area. */
  area: boolean;
}

const OsmPointSchema = z.object({ lat: z.number(), lon: z.number() });
const OsmMemberSchema = z.object({
  type: z.string(),
  role: z.string().optional(),
  geometry: z.array(OsmPointSchema).optional(),
});
/** One element of an Overpass answer made with `out geom`. */
export const OsmElementSchema = z.object({
  type: z.string(),
  id: z.number(),
  tags: z.record(z.string(), z.string()).optional(),
  /** A node's position. */
  lat: z.number().optional(),
  lon: z.number().optional(),
  geometry: z.array(OsmPointSchema).optional(),
  members: z.array(OsmMemberSchema).optional(),
});
export type OsmElement = z.output<typeof OsmElementSchema>;
type OsmPoint = z.output<typeof OsmPointSchema>;

const ROAD = new Set([
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'living_street',
  'service',
]);
const TRAIL = new Set(['track', 'path', 'footway', 'bridleway', 'cycleway', 'steps']);
const WATERWAY = new Set(['stream', 'river', 'drain', 'canal', 'ditch', 'wadi']);

export const PLACE_KINDS = ['city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood'];
const PLACE = new Set(PLACE_KINDS);
/** The road classes whose number is how people know them ("כביש 65"). */
const NUMBERED_ROAD = new Set(['motorway', 'trunk', 'primary', 'secondary']);

/** The Hebrew name when the map has one. */
const nameOf = (tags: Record<string, string>): string | null => tags['name:he'] ?? tags['name'] ?? null;

function roadName(tags: Record<string, string>): string | null {
  const ref = tags['ref'];
  return ref && /^\d+$/.test(ref) && NUMBERED_ROAD.has(tags['highway'] ?? '') ? `כביש ${ref}` : nameOf(tags);
}

/** A settlement or neighbourhood with a name, from its node. */
function placeFeatures(element: OsmElement, tags: Record<string, string>): OsmFeature[] {
  const kind = tags['place'] ?? '';
  const name = nameOf(tags);
  if (!PLACE.has(kind) || !name || element.lat === undefined || element.lon === undefined) return [];
  const wkt = `POINT(${element.lon} ${element.lat})`;
  return [{ feature: 'place', osmId: element.id, kind, name, wkt, area: false }];
}

function waterKind(tags: Record<string, string>): string | null {
  if (tags['natural'] === 'water' || tags['natural'] === 'bay') return tags['natural'];
  return tags['landuse'] === 'reservoir' ? 'reservoir' : null;
}

function buildingKind(tags: Record<string, string>): string | null {
  const building = tags['building'];
  return building && building !== 'no' ? building : null;
}

const ring = (points: readonly OsmPoint[]) => `(${points.map((p) => `${p.lon} ${p.lat}`).join(', ')})`;
const isClosed = (points: readonly OsmPoint[]) => {
  const first = points[0];
  const last = points[points.length - 1];
  return points.length >= 4 && first?.lat === last?.lat && first?.lon === last?.lon;
};

/** The features of a way: a line layer by its tags, and an area layer when it is closed. */
function wayFeatures(element: OsmElement, tags: Record<string, string>, points: readonly OsmPoint[]): OsmFeature[] {
  if (points.length < 2) return [];
  const base = { osmId: element.id, name: nameOf(tags) };
  const line = (feature: OsmLayer, kind: string | null): OsmFeature => ({
    ...base,
    feature,
    kind,
    wkt: `LINESTRING${ring(points)}`,
    area: false,
  });
  const found: OsmFeature[] = [];
  const highway = tags['highway'] ?? '';
  const waterway = tags['waterway'] ?? '';
  if (tags['natural'] === 'coastline') found.push(line('coastline', null));
  else if (ROAD.has(highway)) found.push({ ...line('road', highway), name: roadName(tags) });
  else if (TRAIL.has(highway)) found.push(line('trail', highway));
  else if (WATERWAY.has(waterway)) found.push(line('waterway', waterway));
  if (isClosed(points)) {
    const water = waterKind(tags);
    const building = buildingKind(tags);
    if (water) found.push({ ...line('water', water), area: true });
    if (building) found.push({ ...line('building', building), area: true });
  }
  return found;
}

/** The features of a multipolygon relation: the outlines of all its member ways, built into areas by PostGIS. */
function relationFeatures(element: OsmElement, tags: Record<string, string>): OsmFeature[] {
  if (tags['type'] !== 'multipolygon') return [];
  const rings = (element.members ?? [])
    .filter((member) => member.type === 'way' && (member.geometry?.length ?? 0) >= 2)
    .map((member) => ring(member.geometry ?? []));
  if (rings.length === 0) return [];
  const wkt = `MULTILINESTRING(${rings.join(', ')})`;
  const base = { osmId: -element.id, name: nameOf(tags), wkt, area: true };
  const found: OsmFeature[] = [];
  const water = waterKind(tags);
  const building = buildingKind(tags);
  if (water) found.push({ ...base, feature: 'water', kind: water });
  if (building) found.push({ ...base, feature: 'building', kind: building });
  return found;
}

/** Sorts the elements of an Overpass answer (`out geom`) into terrain features. */
export function osmFeaturesOf(elements: readonly OsmElement[]): OsmFeature[] {
  const found: OsmFeature[] = [];
  for (const element of elements) {
    const tags = element.tags ?? {};
    if (element.type === 'way') found.push(...wayFeatures(element, tags, element.geometry ?? []));
    else if (element.type === 'node') found.push(...placeFeatures(element, tags));
    else if (element.type === 'relation') found.push(...relationFeatures(element, tags));
  }
  return found;
}
