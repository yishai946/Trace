import type { MissionPolygon } from '@trace/schemas';
import { Button } from '../../components/Button';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../../mission/PolygonMark';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import { Callsigns } from './Callsigns';
import { Coverage } from './Coverage';
import styles from './PolygonsPage.module.css';

/** One search area in the table: its coverage, who searches it now, who is assigned, and the jump to the map. */
export function PolygonRow({ row, onOpen }: { row: PolygonRosterRow; onOpen: (polygon: MissionPolygon) => void }) {
  const { polygon, status } = row;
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
        <Coverage polygon={polygon} />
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
