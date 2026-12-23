import type { MissionPolygon } from '@trace/schemas';
import { Button as AriaButton } from 'react-aria-components';
import { isRowClick } from '../../components/rowClick';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../../mission/PolygonMark';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import { Callsigns } from './Callsigns';
import { Coverage } from './Coverage';
import styles from './PolygonsPage.module.css';

/** One search area in the table: its coverage, who searches it now and who is assigned. The row opens it on the map. */
export function PolygonRow({ row, onOpen }: { row: PolygonRosterRow; onOpen: (polygon: MissionPolygon) => void }) {
  const { polygon, status } = row;
  return (
    <tr
      className={styles.openable}
      onClick={(event) => {
        if (isRowClick(event)) onOpen(polygon);
      }}
    >
      <td>
        <span className={styles.who}>
          <PolygonMark status={status} />
          <AriaButton className={styles.nameButton} onPress={() => onOpen(polygon)}>
            {polygon.name}
          </AriaButton>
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
        <Callsigns label={`מחפשים עכשיו ב${polygon.name}`} noun="מחפשים" searchers={row.searching} none="—" />
      </td>
      <td>
        <Callsigns label={`משובצים ב${polygon.name}`} noun="משובצים" searchers={row.assigned} none="אין משובצים" />
      </td>
    </tr>
  );
}
