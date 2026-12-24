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
  /** Fm04 "פרטי נעדר מלאים": the missing person's details, read-only (UC-F04). */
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
  /** The searcher's notifications of the mission, opened from the bell. */
  notifications: '/notifications',
  /** Fm16: more. */
  more: '/more',
  /** Fm15: my missions and their history. */
  myMissions: '/my-missions',
  /** "הפרופיל שלי": what the searcher tells about themselves for assignment (UC-F18). */
  profile: '/profile',
} as const;

export type RouteName = keyof typeof routes;

export interface TabSpec {
  name: RouteName;
  href: (typeof routes)[RouteName];
  label: string;
  icon: IconName;
  /** SOS keeps its danger color in the tab bar. */
  tone?: 'danger';
}

/** The bottom tab bar of the mission screens, in the wireframes' order (right to left). */
export const tabs: TabSpec[] = [
  { name: 'map', href: routes.map, label: 'מסע', icon: 'mission' },
  { name: 'reports', href: routes.reports, label: 'דיווחים', icon: 'reports' },
  { name: 'messages', href: routes.messages, label: 'הודעות', icon: 'messages' },
  { name: 'sos', href: routes.sos, label: 'SOS', icon: 'sos', tone: 'danger' },
  { name: 'more', href: routes.more, label: 'עוד', icon: 'more' },
];
