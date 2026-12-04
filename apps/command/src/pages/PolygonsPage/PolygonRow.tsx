import type { MissionPolygon } from '@trace/schemas';
import { Button } from '../../components/Button';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../../mission/PolygonMark';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import { Callsigns } from './Callsigns';
import styles from './PolygonsPage.module.css';

/** One search area in the table: its coverage, who searches it now, who is assigned, and the jump to the map. */
export function PolygonRow({ row, onOpen }: { row: PolygonRosterRow; onOpen: (polygon: MissionPolygon) => void }) {
  const { polygon, status, coverage } = row;
  const percent = coverage === null ? null : Math.round(coverage);
  return (
    <tr>
      <td>
        <span className={styles.who}>
          <PolygonMark status={status} />
          <span>{polygon.name}</span>
        </span>
      </td>
      <td>
        <span className={styles.badge} data-status={status}>
          {POLYGON_STATUS_LABEL[status]}
        </span>
      </td>
      <td>
        {percent === null ? (
          <span className={styles.meta}>טרם חושב</span>
        ) : (
          <span className={styles.coverage}>
            <span
              className={styles.bar}
              role="progressbar"
              aria-label={`כיסוי ${polygon.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
            >
              <span className={styles.fill} style={{ inlineSize: `${percent}%` }} />
            </span>
            <span className={styles.num}>{percent}%</span>
          </span>
        )}
      </td>
      <td>
        <Callsigns label={`מחפשים עכשיו ב${polygon.name}`} searchers={row.searching} none="—" />
      </td>
      <td>
        <Callsigns label={`משובצים ב${polygon.name}`} searchers={row.assigned} none="אין משובצים" />
      </td>
      <td>
        <Button aria-label={`הצג במפה: ${polygon.name}`} onPress={() => onOpen(polygon)}>
          הצג במפה
        </Button>
      </td>
    </tr>
  );
}
