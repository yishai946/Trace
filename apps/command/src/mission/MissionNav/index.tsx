import { Button } from 'react-aria-components';
import styles from './MissionNav.module.css';
import { NavItem } from './NavItem';

/**
 * What the mission navigation opens. The map, its pages and
 * the mission details. The rally point is a card of the details. The mission control and the join code are views too, but not items: the details page holds them.
 */
export type MissionView =
  | 'map'
  | 'polygons'
  | 'searchers'
  | 'reports'
  | 'sightings'
  | 'messages'
  | 'sos'
  | 'timeline'
  | 'control'
  | 'details'
  | 'join'
  /** A page of the mission that the bell opens; it is not an item of the navigation. */
  | 'notifications'
  /** The phone's "עוד" screen (Cm16): the account and the mission's screens that have no tab; not an item of the navigation. */
  | 'more';

/** The views that are items of the navigation: all but the notifications page and the phone's "עוד". */
export type NavView = Exclude<MissionView, 'notifications' | 'more'>;

/** The views that show the live map under the navigation. */
export const MAP_VIEWS: readonly MissionView[] = ['map'];

/** The mission control and the join code live in the mission details: those views show the details page, and its item is current. */
const DETAILS_VIEWS: readonly MissionView[] = ['details', 'control', 'join'];

interface MissionNavProps {
  missionName: string;
  view: MissionView;
  onNavigate: (view: MissionView) => void;
  /** A number after a label, e.g. the New reports or the active SOS; shown only above zero; null is "not known" and shows "?". */
  counts?: Partial<Record<MissionView, number | null>>;
  /** Only the icons show; every link keeps its name for screen readers and a tooltip-less label. */
  collapsed?: boolean;
  /** Collapses or expands the navigation; without it the toggle is not shown. */
  onToggleCollapsed?: () => void;
}

/** What the number after a label counts, for screen readers: the New reports, the active SOS. */
const countNoun: Partial<Record<NavView, string>> = { sos: 'פעילות' };

const items: { view: NavView; label: string; group: 'pages' | 'mission' }[] = [
  { view: 'map', label: 'מפה', group: 'pages' },
  { view: 'polygons', label: 'אזורי חיפוש', group: 'pages' },
  { view: 'searchers', label: 'מחפשים', group: 'pages' },
  { view: 'reports', label: 'דיווחים', group: 'pages' },
  { view: 'sightings', label: 'תצפיות', group: 'pages' },
  { view: 'messages', label: 'הודעות', group: 'pages' },
  { view: 'sos', label: 'SOS', group: 'pages' },
  { view: 'timeline', label: 'ציר זמן', group: 'pages' },
  { view: 'details', label: 'פרטי מסע', group: 'mission' },
];

/**
 * Mission navigation (Trace Wireframes Cd14, Cd10 `tcx-nav`): the live map and its pages, then the mission's own views
 * (details), which open as pages and not as dialogs. It collapses to icons.
 */
export function MissionNav({
  missionName,
  view,
  onNavigate,
  counts,
  collapsed = false,
  onToggleCollapsed,
}: MissionNavProps) {
  const row = (item: (typeof items)[number]) => (
    <NavItem
      key={item.view}
      view={item.view}
      label={item.label}
      current={item.view === 'details' ? DETAILS_VIEWS.includes(view) : item.view === view}
      count={counts?.[item.view]}
      noun={countNoun[item.view] ?? 'חדשים'}
      collapsed={collapsed}
      onOpen={() => onNavigate(item.view)}
    />
  );
  return (
    <nav aria-label="ניווט מסע" className={styles.nav} data-collapsed={collapsed || undefined}>
      <div className={styles.body}>
        <div className={styles.head}>
          {!collapsed && (
            <div className={styles.label} title={missionName}>
              {missionName}
            </div>
          )}
          {onToggleCollapsed && (
            <Button
              className={styles.toggle}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'הרחבת התפריט' : 'כיווץ התפריט'}
              onPress={onToggleCollapsed}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <path d="M9 4v16" />
              </svg>
            </Button>
          )}
        </div>
        {items.filter((item) => item.group === 'pages').map(row)}
        <div className={styles.divider} role="separator" />
        {items.filter((item) => item.group === 'mission').map(row)}
      </div>
    </nav>
  );
}
