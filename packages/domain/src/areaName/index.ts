/** Automatic names of search areas: a short number, never reused in a mission, and a place ("7 · צפון סולם"). */

const NUMBERED = /^(?:פוליגון (\d+)|(\d+)(?: · .*)?)$/;
/** A place part longer than this is cut, so a name stays within the 60 characters a polygon's name may have. */
const PLACE_MAX = 52;

/**
 * The number of the next area: past every number among the mission's polygon names and past how many polygons it ever
 * had, so a number does not come back after its area was deleted or renamed.
 */
export function nextAreaNumber(names: readonly string[]): number {
  let highest = names.length;
  for (const name of names) {
    const match = NUMBERED.exec(name);
    if (match) highest = Math.max(highest, Number(match[1] ?? match[2]));
  }
  return highest + 1;
}

/** The name of area `number`; without a known place it is "פוליגון N". */
export function areaName(number: number, place?: string | null): string {
  return place ? `${number} · ${place.slice(0, PLACE_MAX)}` : `פוליגון ${number}`;
}

/** A name is in Hebrew: the map also has Arabic and Latin names, which do not read inside a Hebrew phrase. */
const HEBREW = /[א-ת]/;

/** The number alone of an automatic name, for where there is no room for the whole of it. Other names are kept. */
export function shortAreaName(name: string): string {
  return /^(\d+) · /.exec(name)?.[1] ?? name;
}

/** A named line (road or stream) and how much of it runs through the area. */
export interface NamedLine {
  name: string;
  insideMeters: number;
}

/** A settlement or neighbourhood near the area. */
export interface NearbyPlace {
  name: string;
  /** 0 when the place itself is inside the area. */
  distanceMeters: number;
  /** From the place to the middle of the area, clockwise from north. */
  bearingDegrees: number;
}

export interface AreaSurroundings {
  places: readonly NearbyPlace[];
  lines: readonly NamedLine[];
  /** The side of a square of the area's size: what a line must cover to name it. */
  acrossMeters: number;
  /** From the last known point to the middle of the area. */
  fromLkp: { distanceMeters: number; bearingDegrees: number } | null;
}

/** Closer than this, the area is that side of the place ("צפון סולם"); farther, it lies beside it ("צפונית לסולם"). */
const PART_OF_PLACE_METERS = 700;
const NEAR_PLACE_METERS = 1500;
const FAR_PLACE_METERS = 4000;
const SHORT_LINE_METERS = 100;
const AT_LKP_METERS = 150;
const MAX_CANDIDATES = 5;

const SIDES = ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'] as const;
const TOWARDS = [
  'צפונית',
  'צפון־מזרחית',
  'מזרחית',
  'דרום־מזרחית',
  'דרומית',
  'דרום־מערבית',
  'מערבית',
  'צפון־מערבית',
] as const;

const sector = (degrees: number) => ((Math.round(degrees / 45) % 8) + 8) % 8;

const distanceText = (meters: number) =>
  meters < 950 ? `${Math.round(meters / 100) * 100} מ׳` : `${Math.round(meters / 100) / 10} ק״מ`;

function byPlace({ name, distanceMeters, bearingDegrees }: NearbyPlace): string {
  if (distanceMeters === 0) return name;
  if (distanceMeters <= PART_OF_PLACE_METERS) return `${SIDES[sector(bearingDegrees)]} ${name}`;
  return `${TOWARDS[sector(bearingDegrees)]} ל${name}`;
}

function byLkp({ distanceMeters, bearingDegrees }: NonNullable<AreaSurroundings['fromLkp']>): string {
  if (distanceMeters < AT_LKP_METERS) return 'סביב הנקודה האחרונה';
  return `${distanceText(distanceMeters)} ${TOWARDS[sector(bearingDegrees)]} לנקודה האחרונה`;
}

/**
 * The names an area could have, the best by rule first: a place inside it, a road or stream that crosses it, a near
 * place, a short stretch of road or stream, a farther place, and where it lies from the last known point.
 */
export function areaNameCandidates({ places, lines, acrossMeters, fromLkp }: AreaSurroundings): string[] {
  const near = places.filter((p) => HEBREW.test(p.name)).sort((a, b) => a.distanceMeters - b.distanceMeters);
  const long = lines.filter((line) => HEBREW.test(line.name)).sort((a, b) => b.insideMeters - a.insideMeters);
  const crossing = long.filter((line) => line.insideMeters >= acrossMeters / 2);
  const touching = long.filter((line) => !crossing.includes(line) && line.insideMeters >= SHORT_LINE_METERS);
  const names = [
    ...near.filter((p) => p.distanceMeters === 0).map(byPlace),
    ...crossing.slice(0, 2).map((line) => `לאורך ${line.name}`),
    ...near.filter((p) => p.distanceMeters > 0 && p.distanceMeters <= NEAR_PLACE_METERS).map(byPlace),
    ...touching.slice(0, 1).map((line) => `ליד ${line.name}`),
    ...near
      .filter((p) => p.distanceMeters > NEAR_PLACE_METERS && p.distanceMeters <= FAR_PLACE_METERS)
      .slice(0, 1)
      .map(byPlace),
    ...(fromLkp ? [byLkp(fromLkp)] : []),
  ];
  // Cut here, so every candidate fits where a place or a name is carried.
  const unique = [...new Set(names.map((name) => name.slice(0, PLACE_MAX)))];
  // The last known point is always one of the choices: it is the only one that does not need the map's names.
  const fallback = fromLkp ? byLkp(fromLkp) : null;
  const kept = unique.slice(0, MAX_CANDIDATES);
  if (fallback && !kept.includes(fallback)) kept[kept.length - 1] = fallback;
  return kept;
}
