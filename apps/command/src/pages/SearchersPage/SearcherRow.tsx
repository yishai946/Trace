import { formatPhone } from '@trace/domain';
import type { MissionPolygon, Participant } from '@trace/schemas';
import { Button as AriaButton } from 'react-aria-components';
import styles from './SearchersPage.module.css';
import { CallButton } from '../../components/CallButton';
import { CallsignChip } from '../../components/CallsignChip';
import { statusLabel } from '../../mission/participantStatus';
import { DeviceCell } from './DeviceCell';
import { PolygonCell } from './PolygonCell';
import { RowMenu } from './RowMenu';

interface SearcherRowProps {
  participant: Participant;
  /** The assigned polygon's name, or `—`. */
  polygonName: string;
  polygons: MissionPolygon[];
  /** The searcher is outside the polygon they are searching in (UC-S04). */
  outside?: boolean;
  onOpen?: (participantId: string) => void;
  onAssign?: (participantId: string, polygonId: string) => void;
  onEnd?: (participantId: string) => void;
}

/** A click on the row itself, not on a control in it, nor one bubbling up from a menu or dialog (those render elsewhere). */
function isRowClick(event: React.MouseEvent<HTMLElement>): boolean {
  const { target, currentTarget } = event;
  return (
    target instanceof Element &&
    currentTarget.contains(target) &&
    !target.closest('button, a, [role="menu"], [role="dialog"]')
  );
}

/** One searcher in the pool table (wireframe Cd08). The row opens the searcher; its other actions are the polygon cell, call and "⋯". */
export function SearcherRow({
  participant: p,
  polygonName,
  polygons,
  outside,
  onOpen,
  onAssign,
  onEnd,
}: SearcherRowProps) {
  const name = onOpen ? (
    <AriaButton className={styles.name} onPress={() => onOpen(p.id)}>
      {p.name}
    </AriaButton>
  ) : (
    <span className={styles.name}>{p.name}</span>
  );
  return (
    <tr
      className={onOpen ? styles.openable : undefined}
      onClick={(event) => {
        if (onOpen && isRowClick(event)) onOpen(p.id);
      }}
    >
      <td>
        <span className={styles.who}>
          <CallsignChip callsign={p.callsign} state={p.status === 'available' ? 'waiting' : 'normal'} />
          <span className={styles.identity}>
            {name}
            <span className={[styles.num, styles.meta].join(' ')}>{formatPhone(p.phone)}</span>
          </span>
        </span>
      </td>
      <td>
        <span className={styles.badge}>{statusLabel(p)}</span>
      </td>
      <td>
        <span className={styles.deviceInfo}>
          <PolygonCell participant={p} polygonName={polygonName} polygons={polygons} onAssign={onAssign} />
          {outside && <span className={styles.warning}>מחוץ לפוליגון</span>}
        </span>
      </td>
      <td>
        <DeviceCell participant={p} />
      </td>
      <td>
        <span className={styles.actions}>
          <CallButton phone={p.phone} name={p.name} display="icon" />
          <RowMenu participant={p} onOpen={onOpen} onEnd={onEnd} />
        </span>
      </td>
    </tr>
  );
}
