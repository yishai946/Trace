import type { MissionPolygon } from '@trace/schemas';
import { Button as AriaButton } from 'react-aria-components';
import { isRowClick } from '../../components/rowClick';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../../mission/PolygonMark';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import { Callsigns } from './Callsigns';
import { Coverage } from './Coverage';
import styles from './PolygonsPage.module.css';

/** One search area on the phone (wireframe Cm07): its status, coverage, who searches it and who is assigned. The card opens it on the map. */
export function PolygonCard({ row, onOpen }: { row: PolygonRosterRow; onOpen: (polygon: MissionPolygon) => void }) {
  const { polygon, status } = row;
  return (
    <li
      className={[styles.card, styles.openable].join(' ')}
      onClick={(event) => {
        if (isRowClick(event)) onOpen(polygon);
      }}
    >
      <div className={styles.cardHead}>
        <span className={styles.who}>
          <PolygonMark status={status} />
          <AriaButton className={[styles.nameButton, styles.cardName].join(' ')} onPress={() => onOpen(polygon)}>
            {polygon.name}
          </AriaButton>
        </span>
        <span className={styles.badge} data-status={status}>
          {POLYGON_STATUS_LABEL[status]}
        </span>
      </div>
      <Coverage polygon={polygon} />
      <div className={styles.cardLine}>
        <span className={styles.meta}>מחפשים עכשיו</span>
        <Callsigns label={`מחפשים עכשיו ב${polygon.name}`} noun="מחפשים" searchers={row.searching} none="—" />
      </div>
      <div className={styles.cardLine}>
        <span className={styles.meta}>משובצים</span>
        <Callsigns label={`משובצים ב${polygon.name}`} noun="משובצים" searchers={row.assigned} none="אין משובצים" />
      </div>
    </li>
  );
}
