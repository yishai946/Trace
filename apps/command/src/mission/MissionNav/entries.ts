import type { MissionView, NavView } from '.';

export interface NavLinkEntry {
  view: NavView;
  label: string;
}

export interface NavGroupEntry {
  id: 'search' | 'updates';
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

/** Every screen as a row of its own. The mission details are not here: the top bar opens them. */
export const FULL_NAV: NavEntry[] = [map, polygons, searchers, reports, sightings, messages, sos, timeline];

/**
 * For a short window: five rows. The map, SOS and the Timeline stay one press away; an SOS must never hide inside a
 * group.
 */
export const GROUPED_NAV: NavEntry[] = [
  map,
  { id: 'search', label: 'חיפוש', items: [polygons, searchers] },
  { id: 'updates', label: 'עדכונים', items: [reports, sightings, messages] },
  sos,
  timeline,
];

/** What needs attention inside a group: the sum of the known counts, and whether any of them is not known. */
export function groupCount(items: NavLinkEntry[], counts: Partial<Record<MissionView, number | null>> = {}) {
  return {
    total: items.reduce((sum, item) => sum + (counts[item.view] ?? 0), 0),
    unknown: items.some((item) => counts[item.view] === null),
  };
}
