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
import { RowActions, type PolygonRowActions } from './RowActions';
import { SelectBox } from '../../components/SelectBox';
import type { Selection } from '../../hooks/useSelection';
import styles from './PolygonsPage.module.css';

interface PolygonRowProps {
  trProps?: ComponentProps<'tr'>;
  row: PolygonRosterRow;
  onOpen: (polygon: MissionPolygon) => void;
  /** Missing once the polygons can no longer change: the row has no actions. */
  actions?: PolygonRowActions;
  /** Missing once the mission ended: no "+" beside the assigned searchers. */
  assignment?: AreaAssignment;
  /** What the polygon holds of the probability map; missing while there is no map (UC-C25). */
  priority?: PolygonPriority;
  /** The probability map columns are shown. */
  showPriority?: boolean;
  /** The marks for a group delete; missing once the polygons can no longer change. */
  selection?: Selection;
}

/** One search area in the table: its coverage, who searches it now, who is assigned and its actions. The row opens it on the map. */
export function PolygonRow({
  row,
  trProps,
  onOpen,
  actions,
  assignment,
  priority,
  showPriority,
  selection,
}: PolygonRowProps) {
  const { polygon, status } = row;
  return (
    <tr
      {...trProps}
      className={styles.openable}
      onClick={(event) => {
        if (isRowClick(event)) onOpen(polygon);
      }}
    >
      {selection && (
        <td>
          <SelectBox id={polygon.id} name={polygon.name} selection={selection} />
        </td>
      )}
      <td>
        <span className={styles.who}>
          <PolygonMark status={status} geometry={polygon.geometry} />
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
      {showPriority && (
        <>
          <td>
            <Poa priority={priority} />
          </td>
          <td>
            <Density priority={priority} />
          </td>
        </>
      )}
      <td>
        <Callsigns label={`מחפשים עכשיו ב${polygon.name}`} noun="מחפשים" searchers={row.searching} none="—" />
      </td>
      <td>
        <span className={styles.who}>
          <Callsigns label={`משובצים ב${polygon.name}`} noun="משובצים" searchers={row.assigned} none="אין משובצים" />
          {assignment && <AssignSearcher polygon={polygon} assignment={assignment} />}
        </span>
      </td>
      {actions && (
        <td>
          <RowActions polygon={polygon} status={status} openTasks={row.openTasks} actions={actions} />
        </td>
      )}
    </tr>
  );
}
