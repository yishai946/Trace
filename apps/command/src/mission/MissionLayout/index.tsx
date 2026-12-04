import { useState, type ReactNode } from 'react';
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
export function MissionLayout({
  missionName,
  view,
  onNavigate,
  counts,
  alert,
  children,
}: MissionLayoutProps) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  return (
    <div className={MAP_VIEWS.includes(view) ? styles.start : styles.page}>
      <div className={styles.startColumn}>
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
