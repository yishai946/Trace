import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { AdminMissionItem } from '@trace/schemas';
import { useState } from 'react';
import { MISSION_STATUS_LABELS, formatOpened } from '../../mission/missionStatus';
import { useAdminMissions } from '../adminQueries';
import { MissionsMap } from './MissionsMap';
import styles from './AdminMapPage.module.css';

/** The most missions the list answers with at once. */
const MAP_LIMIT = 100;

interface AdminMapPageProps {
  provider: MapProvider;
  themeId: ThemeId;
}

/**
 * Every mission as a dot at its last known point, by state (UC-C30). View only: no searcher positions, no polygons,
 * nothing about the missing person (decision 120). A click on a dot shows the mission's row.
 */
export function AdminMapPage({ provider, themeId }: AdminMapPageProps) {
  const missions = useAdminMissions({ limit: MAP_LIMIT });
  const [selected, setSelected] = useState<AdminMissionItem | null>(null);
  const items = missions.data?.items ?? [];
  const withPoint = items.filter((m) => m.lastKnownPoint);
  return (
    <section className={styles.page} aria-label="מפת מסעות">
      <MissionsMap key={themeId} provider={provider} themeId={themeId} missions={withPoint} onSelect={setSelected} />
      {missions.isError && (
        <p className={styles.notice} role="alert">
          לא ניתן לטעון מסעות מהשרת.
        </p>
      )}
      {missions.isSuccess && withPoint.length === 0 && (
        <p className={styles.notice}>אין מסעות עם נקודת נראה לאחרונה.</p>
      )}
      {selected && (
        <aside className={styles.card} aria-label="המסע שנבחר">
          <strong>{selected.name}</strong>
          <span>מנהל מסע: {selected.commander.name}</span>
          <span className={styles.status}>
            <span className={styles.dot} data-tone={MISSION_STATUS_LABELS[selected.status].tone} aria-hidden="true" />
            {MISSION_STATUS_LABELS[selected.status].label}
          </span>
          <span>
            נפתח {formatOpened(selected.createdAt)}, {selected.searcherCount} מחפשים, כיסוי {selected.coverage ?? '—'}
            {selected.coverage === null ? '' : '%'}
          </span>
        </aside>
      )}
    </section>
  );
}
