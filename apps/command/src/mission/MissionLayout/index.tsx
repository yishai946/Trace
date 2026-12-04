import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import styles from './MissionLayout.module.css';
import { MAP_VIEWS, MissionNav, type MissionView } from '../MissionNav';

const COLLAPSED_KEY = 'trace.navCollapsed';

/** Whether the commander collapsed the navigation on this device; a blocked storage reads as expanded. */
function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function saveCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
  } catch {
    // The choice only lasts until the page closes.
  }
}

/**
 * Marks the document while the navigation is collapsed, so the panels placed beside it (outside this component) take its
 * narrower width. The mark leaves with the layout.
 */
function useNavCollapsedMark(collapsed: boolean) {
  useEffect(() => {
    const root = document.documentElement;
    if (collapsed) root.setAttribute('data-nav-collapsed', '');
    return () => root.removeAttribute('data-nav-collapsed');
  }, [collapsed]);
}

/** When the open view changes and the focused element left with the old page, focus moves to the navigation link of the new view. */
function useReturnFocusToNav(view: MissionView, navRef: RefObject<HTMLDivElement | null>) {
  const previous = useRef(view);
  useEffect(() => {
    if (previous.current === view) return;
    previous.current = view;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    navRef.current?.querySelector<HTMLElement>('[role="link"][aria-current="page"]')?.focus();
  }, [view, navRef]);
}

interface MissionLayoutProps {
  missionName: string;
  view: MissionView;
  onNavigate: (view: MissionView) => void;
  /** Numbers after the navigation labels, e.g. the New reports. */
  counts?: Partial<Record<MissionView, number | null>>;
  /** The critical SOS alert, under the navigation, in the flow so it covers no page content; it renders nothing when there is none or the view shows it already. */
  alert?: ReactNode;
  /** The page of the open view; nothing on the map views. */
  children?: ReactNode;
}

/**
 * The start-side navigation of a mission, and beside it the page of the open view. One element serves both views, so the
 * navigation is not remounted when the view changes and keyboard focus stays on the link that was activated.
 */
export function MissionLayout({ missionName, view, onNavigate, counts, alert, children }: MissionLayoutProps) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const navRef = useRef<HTMLDivElement>(null);
  useNavCollapsedMark(collapsed);
  useReturnFocusToNav(view, navRef);
  return (
    <div className={MAP_VIEWS.includes(view) ? styles.start : styles.page}>
      <div className={styles.startColumn} ref={navRef}>
        <MissionNav
          missionName={missionName}
          view={view}
          onNavigate={onNavigate}
          counts={counts}
          collapsed={collapsed}
          onToggleCollapsed={() => {
            saveCollapsed(!collapsed);
            setCollapsed(!collapsed);
          }}
        />
        <div className={styles.alert}>{alert}</div>
      </div>
      {children}
    </div>
  );
}
