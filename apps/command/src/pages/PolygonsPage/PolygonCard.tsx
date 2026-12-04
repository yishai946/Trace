import type { MissionPolygon } from '@trace/schemas';
import { Button } from '../../components/Button';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../../mission/PolygonMark';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import { Callsigns } from './Callsigns';
import { Coverage } from './Coverage';
import styles from './PolygonsPage.module.css';

/** One search area on the phone (wireframe Cm07): its status, coverage, who searches it and who is assigned, and the jump to the map. */
export function PolygonCard({ row, onOpen }: { row: PolygonRosterRow; onOpen: (polygon: MissionPolygon) => void }) {
  const { polygon, status } = row;
  return (
    <li className={styles.card}>
      <div className={styles.cardHead}>
        <span className={styles.who}>
          <PolygonMark status={status} />
          <span className={styles.cardName}>{polygon.name}</span>
        </span>
        <span className={styles.badge} data-status={status}>
          {POLYGON_STATUS_LABEL[status]}
        </span>
      </div>
      <Coverage polygon={polygon} />
      <div className={styles.cardLine}>
        <span className={styles.meta}>מחפשים עכשיו</span>
        <Callsigns label={`מחפשים עכשיו ב${polygon.name}`} searchers={row.searching} none="—" />
      </div>
      <div className={styles.cardLine}>
        <span className={styles.meta}>משובצים</span>
        <Callsigns label={`משובצים ב${polygon.name}`} searchers={row.assigned} none="אין משובצים" />
      </div>
      <Button aria-label={`הצג במפה: ${polygon.name}`} onPress={() => onOpen(polygon)}>
        הצג במפה
      </Button>
    </li>
  );
}
