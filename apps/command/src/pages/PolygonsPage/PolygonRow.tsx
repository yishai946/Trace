import type { MissionPolygon, Participant } from '@trace/schemas';
import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../../mission/PolygonMark';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import styles from './PolygonsPage.module.css';

function Callsigns({ label, searchers, none }: { label: string; searchers: Participant[]; none: string }) {
  if (searchers.length === 0) return <span className={styles.meta}>{none}</span>;
  return (
    <ul className={styles.chips} aria-label={label}>
      {searchers.map((p) => (
        <li key={p.id} title={p.name}>
          <CallsignChip callsign={p.callsign} />
        </li>
      ))}
    </ul>
  );
}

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
        <Button aria-label={`הצג ${polygon.name} במפה`} onPress={() => onOpen(polygon)}>
          הצג במפה
        </Button>
      </td>
    </tr>
  );
}
