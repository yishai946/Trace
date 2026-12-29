import type { MissionView, NavView } from '.';

export interface NavLinkEntry {
  view: NavView;
  label: string;
}

export interface NavGroupEntry {
  id: 'search' | 'updates' | 'journey';
  label: string;
  items: NavLinkEntry[];
}

export type NavEntry = NavLinkEntry | NavGroupEntry;

const link = (view: NavView, label: string): NavLinkEntry => ({ view, label });

const map = link('map', 'מפה');
const polygons = link('polygons', 'אזורי חיפוש');
const searchers = link('searchers', 'מחפשים');
const reports = link('reports', 'דיווחים');
const sightings = link('sightings', 'תצפיות');
const messages = link('messages', 'הודעות');
const sos = link('sos', 'SOS');
const timeline = link('timeline', 'ציר זמן');
const details = link('details', 'פרטי מסע');

/** Every screen as a row of its own; the mission's own views come after the divider. */
export const FULL_NAV: { pages: NavEntry[]; mission: NavEntry[] } = {
  pages: [map, polygons, searchers, reports, sightings, messages, sos, timeline],
  mission: [details],
};

/** For a short window: five rows. The map and SOS stay one press away; an SOS must never hide inside a group. */
export const GROUPED_NAV: { pages: NavEntry[]; mission: NavEntry[] } = {
  pages: [
    map,
    { id: 'search', label: 'חיפוש', items: [polygons, searchers] },
    { id: 'updates', label: 'עדכונים', items: [reports, sightings, messages] },
    sos,
  ],
  mission: [{ id: 'journey', label: 'מסע', items: [timeline, details] }],
};

/** The mission control and the join code live in the mission details: those views show the details page. */
const DETAILS_VIEWS: readonly MissionView[] = ['details', 'control', 'join'];

/** Whether the open view is the one this link leads to. */
export function isCurrent(entry: NavLinkEntry, view: MissionView): boolean {
  return entry.view === 'details' ? DETAILS_VIEWS.includes(view) : entry.view === view;
}

/** What needs attention inside a group: the sum of the known counts, and whether any of them is not known. */
export function groupCount(items: NavLinkEntry[], counts: Partial<Record<MissionView, number | null>> = {}) {
  return {
    total: items.reduce((sum, item) => sum + (counts[item.view] ?? 0), 0),
    unknown: items.some((item) => counts[item.view] === null),
  };
}
