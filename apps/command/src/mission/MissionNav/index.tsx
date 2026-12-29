import { Button } from 'react-aria-components';
import styles from './MissionNav.module.css';
import { NavItem } from './NavItem';
import { NavGroup } from './NavGroup';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { FULL_NAV, GROUPED_NAV, groupCount, isCurrent, type NavEntry, type NavLinkEntry } from './entries';
import { useFlyout } from './useFlyout';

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

/**
 * Under this window height the menu of the map's "+" button, which opens upward, would reach the nine rows of the
 * navigation: the rows are grouped into five.
 */
export const SHORT_NAV_QUERY = '(height < 700px)';

const GROUP_IDS = ['search', 'updates', 'journey'] as const;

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
  const nav = useMediaQuery(SHORT_NAV_QUERY) ? GROUPED_NAV : FULL_NAV;
  const { open, close, hover, press } = useFlyout(GROUP_IDS);
  const link = (item: NavLinkEntry, inGroup = false) => (
    <NavItem
      key={item.view}
      view={item.view}
      label={item.label}
      current={isCurrent(item, view)}
      count={counts?.[item.view]}
      collapsed={collapsed && !inGroup}
      onOpen={() => {
        close();
        onNavigate(item.view);
      }}
    />
  );
  const row = (entry: NavEntry) =>
    'view' in entry ? (
      link(entry)
    ) : (
      <NavGroup
        key={entry.id}
        group={entry}
        current={entry.items.some((item) => isCurrent(item, view))}
        count={groupCount(entry.items, counts)}
        collapsed={collapsed}
        open={open?.id === entry.id ? open : null}
        onHover={() => hover(entry.id)}
        onPress={(fromKeyboard) => press(entry.id, fromKeyboard)}
        onClose={close}
      >
        {entry.items.map((item) => link(item, true))}
      </NavGroup>
    );
  return (
    <nav data-mission-nav aria-label="ניווט מסע" className={styles.nav} data-collapsed={collapsed || undefined}>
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
      {nav.pages.map(row)}
      <div className={styles.divider} role="separator" />
      {nav.mission.map(row)}
    </nav>
  );
}
