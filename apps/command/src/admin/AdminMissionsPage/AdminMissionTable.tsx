import { isMissionEnded } from '@trace/domain';
import type { AdminMissionItem } from '@trace/schemas';
import { MISSION_STATUS_LABELS, formatOpened } from '../../mission/missionStatus';
import { Button } from '../../components/Button';
import styles from './AdminMissionsPage.module.css';

const coordinates = (item: AdminMissionItem) => {
  const point = item.lastKnownPoint?.position.coordinates;
  return point ? `${point[1].toFixed(4)}, ${point[0].toFixed(4)}` : '—';
};

interface AdminMissionTableProps {
  missions: AdminMissionItem[];
  online: boolean;
  onReplace: (mission: AdminMissionItem) => void;
}

/**
 * The missions as a table, with nothing that identifies the missing person (decision 120). The only action is replacing
 * the commander of a mission that has not ended (decision 122).
 */
export function AdminMissionTable({ missions, online, onReplace }: AdminMissionTableProps) {
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">מסע</th>
          <th scope="col">מנהל מסע</th>
          <th scope="col">מצב</th>
          <th scope="col">נפתח</th>
          <th scope="col">הסתיים</th>
          <th scope="col">מחפשים</th>
          <th scope="col">כיסוי</th>
          <th scope="col">נראה לאחרונה</th>
          <th scope="col">פעולות</th>
        </tr>
      </thead>
      <tbody>
        {missions.map((m) => {
          const status = MISSION_STATUS_LABELS[m.status];
          return (
            <tr key={m.id}>
              <td className={styles.name}>{m.name}</td>
              <td>{m.commander.name}</td>
              <td>
                <span className={styles.status}>
                  <span className={styles.dot} data-tone={status.tone} aria-hidden="true" />
                  {status.label}
                </span>
              </td>
              <td className={styles.muted}>{formatOpened(m.createdAt)}</td>
              <td className={styles.muted}>{m.endedAt ? formatOpened(m.endedAt) : '—'}</td>
              <td className={styles.number}>{m.searcherCount}</td>
              <td className={styles.number}>{m.coverage === null ? '—' : `${m.coverage}%`}</td>
              <td className={styles.number}>{coordinates(m)}</td>
              <td>
                {!isMissionEnded(m.status) && (
                  <Button
                    size="sm"
                    isDisabled={!online}
                    aria-label={`החלפת מנהל: ${m.name}`}
                    onPress={() => onReplace(m)}
                  >
                    החלפת מנהל…
                  </Button>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
