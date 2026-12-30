import type { MissionPolygon } from '@trace/schemas';
import type { ComponentProps } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { isRowClick } from '../../components/rowClick';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../../mission/PolygonMark';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import { AssignSearcher, type AreaAssignment } from './AssignSearcher';
import { Callsigns } from './Callsigns';
import { Coverage } from './Coverage';
import type { PolygonPriority } from '../../mission/polygonPriority';
import { Density } from './Density';
import { Poa } from './Poa';
import { PoaHint } from './PoaHint';
import { RowActions, type PolygonRowActions } from './RowActions';
import { SelectBox } from '../../components/SelectBox';
import type { Selection } from '../../hooks/useSelection';
import styles from './PolygonsPage.module.css';

interface PolygonCardProps {
  itemProps?: ComponentProps<'li'>;
  row: PolygonRosterRow;
  onOpen: (polygon: MissionPolygon) => void;
  /** Missing once the polygons can no longer change: the card has no actions. */
  actions?: PolygonRowActions;
  /** Missing once the mission ended: no "+" beside the assigned searchers. */
  assignment?: AreaAssignment;
  priority?: PolygonPriority;
  showPriority?: boolean;
  /** The marks for a group delete; missing once the polygons can no longer change. */
  selection?: Selection;
}

/** One search area on the phone (wireframe Cm07): its status, coverage, who searches it, who is assigned and its actions. The card opens it on the map. */
export function PolygonCard({
  row,
  itemProps,
  onOpen,
  actions,
  assignment,
  priority,
  showPriority,
  selection,
}: PolygonCardProps) {
  const { polygon, status } = row;
  return (
    // The item is what the list measures, so the space under the card belongs to it.
    <li {...itemProps} className={styles.cardItem}>
      <div
        className={[styles.card, styles.openable].join(' ')}
        onClick={(event) => {
          if (isRowClick(event)) onOpen(polygon);
        }}
      >
        <div className={styles.cardHead}>
          <span className={styles.who}>
            {selection && <SelectBox id={polygon.id} name={polygon.name} selection={selection} />}
            <PolygonMark status={status} geometry={polygon.geometry} />
            <AriaButton className={[styles.nameButton, styles.cardName].join(' ')} onPress={() => onOpen(polygon)}>
              {polygon.name}
            </AriaButton>
          </span>
          <span className={styles.badge} data-status={status}>
            {POLYGON_STATUS_LABEL[status]}
          </span>
        </div>
        <Coverage polygon={polygon} />
        {showPriority && (
          <div className={styles.cardLine}>
            <span className={styles.meta}>
              הסתברות (POA)
              <PoaHint />
            </span>
            <span>
              <Poa priority={priority} /> · <Density priority={priority} />
            </span>
          </div>
        )}
        <div className={styles.cardLine}>
          <span className={styles.meta}>מחפשים עכשיו</span>
          <Callsigns label={`מחפשים עכשיו ב${polygon.name}`} noun="מחפשים" searchers={row.searching} none="—" />
        </div>
        <div className={styles.cardLine}>
          <span className={styles.meta}>משובצים</span>
          <Callsigns label={`משובצים ב${polygon.name}`} noun="משובצים" searchers={row.assigned} none="אין משובצים" />
          {assignment && <AssignSearcher polygon={polygon} assignment={assignment} />}
        </div>
        {actions && <RowActions polygon={polygon} status={status} openTasks={row.openTasks} actions={actions} />}
      </div>
    </li>
  );
}
