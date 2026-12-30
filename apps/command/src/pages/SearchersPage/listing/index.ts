import { LOW_BATTERY_PERCENT } from '@trace/domain';
import type { Participant } from '@trace/schemas';
import { clampRange, type Range } from '../../../components/FilterDrawer/range';
import { isSearching, lastReportAt } from '../../../mission/participantStatus';

export const SORT_KEYS = ['state', 'name', 'callsign', 'battery', 'updated'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export const STATUS_IDS = ['searching', 'available', 'assigned', 'paused', 'finished', 'ended'] as const;
export type StatusId = (typeof STATUS_IDS)[number];

/** What a commander has to look into. */
export const ATTENTION_IDS = ['sos', 'offline', 'gps', 'battery', 'outside'] as const;
export type AttentionId = (typeof ATTENTION_IDS)[number];

/** The area filter's value for searchers who have no area. */
export const NO_AREA = 'none';

export const BATTERY_BOUNDS: Range = [0, 100];

export interface Filters {
  /** Empty for every status. */
  status: StatusId | '';
  /** Empty for every searcher, `NO_AREA`, or an area's id. */
  area: string;
  attention: AttentionId | '';
  /** Missing while the whole range is shown, so a searcher who reported no battery is not hidden by it. */
  battery?: Range | undefined;
}

export const NO_FILTERS: Filters = { status: '', area: '', attention: '' };

/** What is known about the searchers beside their own record. */
export interface Alerts {
  /** Participants with an active SOS: listed first, whatever is searched or filtered. */
  sos: ReadonlySet<string>;
  outside: ReadonlySet<string>;
}

export function statusOf(p: Participant): StatusId {
  if (p.status === 'available' || p.status === 'ended') return p.status;
  return p.taskStatus === null || p.taskStatus === 'ready' ? 'assigned' : p.taskStatus;
}

/** Connectivity, GPS and battery need attention only while searching: otherwise the phone is idle. */
function needs(p: Participant, attention: AttentionId, { sos, outside }: Alerts): boolean {
  switch (attention) {
    case 'sos':
      return sos.has(p.id);
    case 'outside':
      return outside.has(p.id);
    case 'offline':
      return isSearching(p) && p.offline;
    case 'gps':
      return isSearching(p) && p.gpsUnavailableSince !== null;
    case 'battery':
      return isSearching(p) && p.battery !== null && p.battery.level < LOW_BATTERY_PERCENT;
  }
}

function matches(p: Participant, filters: Filters, alerts: Alerts): boolean {
  if (filters.status !== '' && statusOf(p) !== filters.status) return false;
  if (filters.area !== '' && (p.polygonId ?? NO_AREA) !== filters.area) return false;
  if (filters.attention !== '' && !needs(p, filters.attention, alerts)) return false;
  if (!filters.battery) return true;
  const [min, max] = clampRange(filters.battery, BATTERY_BOUNDS);
  return p.battery !== null && p.battery.level >= min && p.battery.level <= max;
}

export function filterSearchers(list: readonly Participant[], query: string, filters: Filters, alerts: Alerts) {
  const text = query.trim().toLocaleLowerCase('he');
  return list.filter(
    (p) => alerts.sos.has(p.id) || (p.name.toLocaleLowerCase('he').includes(text) && matches(p, filters, alerts)),
  );
}

/**
 * Those searching right now first (their device state is what the commander watches), then waiting searchers, the
 * candidates for assignment (UC-C08 step 3), then assigned, paused and finished ones.
 */
const GROUP: Record<StatusId, number> = { searching: 0, available: 1, assigned: 2, finished: 2, ended: 2, paused: 3 };

/** The number a sort goes by; null when the searcher has none. */
function valueOf(p: Participant, sort: Exclude<SortKey, 'name'>): number | null {
  if (sort === 'state') return GROUP[statusOf(p)];
  if (sort === 'callsign') return p.callsign;
  if (sort === 'battery') return p.battery?.level ?? null;
  const at = lastReportAt(p);
  return at ? Date.parse(at) : null;
}

/** An active SOS first, then the chosen order, then the callsign; searchers with no value stay last both ways. */
export function sortSearchers(
  list: readonly Participant[],
  sort: SortKey,
  ascending: boolean,
  sos: ReadonlySet<string>,
): Participant[] {
  const direction = ascending ? 1 : -1;
  const compare = (a: Participant, b: Participant): number => {
    if (sort === 'name') return a.name.localeCompare(b.name, 'he') * direction;
    const [x, y] = [valueOf(a, sort), valueOf(b, sort)];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return (x - y) * direction;
  };
  return [...list].sort(
    (a, b) => Number(sos.has(b.id)) - Number(sos.has(a.id)) || compare(a, b) || a.callsign - b.callsign,
  );
}

export const filterCount = ({ status, area, attention, battery }: Filters) =>
  [status, area, attention].filter(Boolean).length + Number(!!battery);
