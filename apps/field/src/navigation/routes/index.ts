import type { IconName } from '../../components/Icon';

/** Every screen of the Field app (Trace Wireframes `Fm*`). Files live in `src/app/`. */
export const routes = {
  /** The start gate: where a launch or a fresh sign-in goes (UC-F01). */
  start: '/',
  /** Fm01: phone and code sign-in (UC-F01). */
  login: '/login',
  /** UC-F01: the searcher's name on first sign-in. */
  name: '/name',
  /** Fm02: join a mission by QR or code (UC-F02). */
  join: '/join',
  /** Fm04 to Fm06: the mission and its map. */
  map: '/map',
  /** Fm10: reports in my polygon, as a list and on the map (UC-F11). */
  reports: '/reports',
  /** The "הנעדר" tab: who is searched for, read-only (UC-F04). */
  missingPerson: '/missing-person',
  /** Fm09: report a sighting of the missing person (UC-F10). */
  sighting: '/sighting',
  /** Fm08: a new report. */
  report: '/report',
  /** Edit my own report: category and text (UC-C11, decision 88). Opened with `?id=` of the report. */
  reportEdit: '/report-edit',
  /** Fm11: messages from the commander. */
  messages: '/messages',
  /** Fm12: SOS. */
  sos: '/sos',
  /** Fm12 opened over a report form, so "back" returns to the form (#1239). */
  sosOverForm: '/sos-over-form',
  /** Fm16: more. */
  more: '/more',
  /** Fm15: my missions and their history. */
  myMissions: '/my-missions',
  /** One ended mission of my missions, read-only (UC-F17). Opened with `?id=` of the mission. */
  history: '/history',
  /** "הפרופיל שלי": what the searcher tells about themselves for assignment (UC-F18). */
  profile: '/profile',
} as const;

export type RouteName = keyof typeof routes;

export interface TabSpec {
  name: RouteName;
  href: (typeof routes)[RouteName];
  label: string;
  icon: IconName;
}

/** The bottom tab bar of the mission screens, in the order of the redesign, right to left (#1135). */
export const tabs: TabSpec[] = [
  { name: 'map', href: routes.map, label: 'מפה', icon: 'map' },
  { name: 'missingPerson', href: routes.missingPerson, label: 'הנעדר', icon: 'person' },
  { name: 'reports', href: routes.reports, label: 'דיווחים', icon: 'list' },
  { name: 'messages', href: routes.messages, label: 'הודעות', icon: 'messages' },
  { name: 'more', href: routes.more, label: 'עוד', icon: 'more' },
];
