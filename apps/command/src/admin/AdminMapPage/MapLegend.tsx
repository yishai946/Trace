import { MISSION_STATUS_LABELS } from '../../mission/missionStatus';
import styles from './AdminMapPage.module.css';

/** What each dot colour on the admin's map stands for. Both ended states share one colour. */
const ENTRIES = [
  { tone: MISSION_STATUS_LABELS.active.tone, label: MISSION_STATUS_LABELS.active.label },
  { tone: MISSION_STATUS_LABELS.paused.tone, label: MISSION_STATUS_LABELS.paused.label },
  { tone: MISSION_STATUS_LABELS.ended_stopped.tone, label: 'הסתיים' },
];

export function MapLegend() {
  return (
    <ul className={styles.legend} aria-label="מקרא">
      {ENTRIES.map((entry) => (
        <li key={entry.tone} className={styles.status}>
          <span className={styles.dot} data-tone={entry.tone} aria-hidden="true" />
          {entry.label}
        </li>
      ))}
    </ul>
  );
}
