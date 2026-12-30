import { bestMatching } from './matching';
import { isExperienced, isHardGround, placesOf, placeValue, teamSizeOf, type Place } from './places';
import type { PlanArea, PlanSearcher } from './types';

/*
 * The group matched to the places, with the two things one matching cannot hold: a team is not filled past its size
 * by people who stay where they are, and nobody inexperienced ends up alone on hard ground.
 */

export interface Placement {
  /** The area of each searcher, in the order given; undefined for one without any. */
  areas: (PlanArea | undefined)[];
  value: number;
}

interface Rules {
  /** `searcher:area` pairs safety ruled out. */
  barred: ReadonlySet<string>;
  /** Searchers who must go to one area: the company of someone who would be alone there. */
  pinned: ReadonlyMap<string, string>;
  /** Places taken off an area, for the people who stay in it beyond its free places. */
  taken: ReadonlyMap<string, number>;
}

/** Makes a pinned searcher's place count before any other. */
const PINNED_VALUE = 10_000;

/** Their own area, kept without taking a place: what staying is worth when the area needs nobody more. */
const stayPlace = (area: PlanArea): Place => ({ area, value: 0 });

/** One matching. A searcher without a place stays in the area they are in. */
function matchOnce(people: readonly PlanSearcher[], areas: readonly PlanArea[], rules: Rules): Placement {
  const open = areas.map((area) => ({
    ...area,
    others: { ...area.others, count: area.others.count + (rules.taken.get(area.id) ?? 0) },
  }));
  const places = placesOf(open);
  const stays = people.map((searcher) => areas.find((area) => area.id === searcher.areaId));
  const columns: { place: Place; only?: string }[] = [
    ...places.map((place) => ({ place })),
    ...stays.flatMap((area, index) => (area ? [{ place: stayPlace(area), only: people[index]?.id }] : [])),
  ];
  const values = people.map((searcher) =>
    columns.map(({ place, only }) => {
      const pin = rules.pinned.get(searcher.id);
      const ruledOut = only !== undefined && only !== searcher.id;
      if (ruledOut || rules.barred.has(`${searcher.id}:${place.area.id}`)) return null;
      if (pin !== undefined && pin !== place.area.id) return null;
      return placeValue(searcher, place, areas) + (pin === undefined ? 0 : PINNED_VALUE);
    }),
  );
  const chosen = bestMatching(values);
  let value = 0;
  const placed = people.map((searcher, index) => {
    const column = columns[chosen[index] ?? -1];
    if (column) value += placeValue(searcher, column.place, areas);
    const id = column?.place.area.id ?? stays[index]?.id;
    return areas.find((area) => area.id === id);
  });
  return { areas: placed, value };
}

const countIn = (placement: Placement, areaId: string) => placement.areas.filter((area) => area?.id === areaId).length;

/** An area that newcomers fill past its size because of those who stay in it. */
function overfilled(people: readonly PlanSearcher[], areas: readonly PlanArea[], placement: Placement) {
  return areas.find(
    (area) =>
      area.others.count + countIn(placement, area.id) > teamSizeOf(area) &&
      placement.areas.some((chosen, index) => chosen?.id === area.id && people[index]?.areaId !== area.id),
  );
}

function matchWithinTeams(people: readonly PlanSearcher[], areas: readonly PlanArea[], rules: Omit<Rules, 'taken'>) {
  const taken = new Map<string, number>();
  for (;;) {
    const placement = matchOnce(people, areas, { ...rules, taken });
    const full = overfilled(people, areas, placement);
    const used = full ? (taken.get(full.id) ?? 0) : 0;
    if (!full || used >= teamSizeOf(full)) return placement;
    taken.set(full.id, used + 1);
  }
}

/**
 * Someone inexperienced the placement leaves alone on hard ground, when the plan is what left them so: sent there, or
 * their company taken away.
 */
function findAlone(people: readonly PlanSearcher[], areas: readonly PlanArea[], placement: Placement) {
  for (const [index, searcher] of people.entries()) {
    const area = placement.areas[index];
    if (!area || isExperienced(searcher) || !isHardGround(area)) continue;
    if (area.others.count + countIn(placement, area.id) >= 2) continue;
    const wasAlone =
      searcher.areaId === area.id &&
      area.others.count + people.filter((person) => person.areaId === area.id).length < 2;
    if (!wasAlone) return { searcher, area };
  }
  return null;
}

/** The best placement in which someone joins the one who would be alone, or null when nobody can. */
function withCompany(
  people: readonly PlanSearcher[],
  areas: readonly PlanArea[],
  rules: Omit<Rules, 'taken'>,
  alone: { searcher: PlanSearcher; area: PlanArea },
) {
  let best: { placement: Placement; rules: Omit<Rules, 'taken'> } | null = null;
  if (teamSizeOf(alone.area) - alone.area.others.count < 2) return best;
  for (const partner of people) {
    if (partner.id === alone.searcher.id || rules.pinned.has(partner.id)) continue;
    const pinned = new Map([...rules.pinned, [alone.searcher.id, alone.area.id], [partner.id, alone.area.id]]);
    const next = { barred: rules.barred, pinned };
    const placement = matchWithinTeams(people, areas, next);
    if (countIn(placement, alone.area.id) < 2) continue;
    if (!best || placement.value > best.placement.value) best = { placement, rules: next };
  }
  return best;
}

const keyOf = (alone: { searcher: PlanSearcher; area: PlanArea }) => `${alone.searcher.id}:${alone.area.id}`;

/** Every pair that would leave someone alone is ruled out, until nobody is or nothing more can be ruled out. */
function barUntilSafe(people: readonly PlanSearcher[], areas: readonly PlanArea[], start: Omit<Rules, 'taken'>) {
  let rules = start;
  for (;;) {
    const placement = matchWithinTeams(people, areas, rules);
    const alone = findAlone(people, areas, placement);
    if (!alone || rules.barred.has(keyOf(alone))) return { ...placement, barred: rules.barred };
    rules = { ...rules, barred: new Set([...rules.barred, keyOf(alone)]) };
  }
}

/**
 * The placement of the group. For each person who would be alone on hard ground, the better of two ways out is taken:
 * bringing them company, or not sending them there.
 */
export function placeGroup(people: readonly PlanSearcher[], areas: readonly PlanArea[]) {
  let rules: Omit<Rules, 'taken'> = { barred: new Set(), pinned: new Map() };
  let placement = matchWithinTeams(people, areas, rules);
  for (;;) {
    const alone = findAlone(people, areas, placement);
    if (!alone || rules.barred.has(keyOf(alone))) return { ...placement, barred: rules.barred };
    const without = barUntilSafe(people, areas, { ...rules, barred: new Set([...rules.barred, keyOf(alone)]) });
    const joined = withCompany(people, areas, rules, alone);
    if (!joined || joined.placement.value < without.value) return without;
    ({ placement, rules } = joined);
  }
}
