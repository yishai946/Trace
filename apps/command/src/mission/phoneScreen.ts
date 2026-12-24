import type { MissionView } from './MissionNav';

/** The phone views that replace the map with a screen of their own (Cm10, Cm11, Cm12; the sightings open from the Reports screen, not from a tab), the search areas (Cm07 lists them) the notifications, the mission details (Cm05, from the bar), the Timeline (Cm14) and "עוד" (Cm16, from the bar). */
export const PHONE_SCREENS = [
  'polygons',
  'reports',
  'sightings',
  'messages',
  'sos',
  'notifications',
  'details',
  'timeline',
  'more',
] as const;
export type PhoneScreen = 'map' | (typeof PHONE_SCREENS)[number];

/** The screen a view shows on the phone: its own, or the map. */
export const phoneScreenOf = (view: MissionView): PhoneScreen => PHONE_SCREENS.find((s) => s === view) ?? 'map';
