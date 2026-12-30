import { formatPhone } from '@trace/domain';
import type { MissionPolygon, Participant } from '@trace/schemas';
import type { ComponentProps } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import styles from './SearchersPage.module.css';
import { CallButton } from '../../components/CallButton';
import { CallsignChip } from '../../components/CallsignChip';
import { isRowClick } from '../../components/rowClick';
import { SelectBox } from '../../components/SelectBox';
import type { Selection } from '../../hooks/useSelection';
import type { AssignmentAdvice } from '../../mission/assignmentAdvice';
import { ProfileBrief } from '../../mission/ProfileBrief';
import { statusLabel } from '../../mission/participantStatus';
import { DeviceCell } from './DeviceCell';
import { PolygonCell } from './PolygonCell';
import { RowMenu } from './RowMenu';

/** What a row lets the commander do. */
export interface SearcherRowActions {
  onOpen?: (participantId: string) => void;
  onShowOnMap?: (participantId: string) => void;
  onAssign?: (participantId: string, polygonId: string) => void;
  onUnassign?: (participantId: string) => void;
  onEnd?: (participantId: string) => void;
}

interface SearcherRowProps extends SearcherRowActions {
  rowProps?: ComponentProps<'tr'>;
  participant: Participant;
  /** The assigned polygon's name, or `—`. */
  polygonName: string;
  polygons: MissionPolygon[];
  /** How this searcher's profile suits the areas (UC-C26); without it the areas are listed as they come. */
  advice?: AssignmentAdvice;
  /** The searcher is outside the polygon they are searching in (UC-S04). */
  outside?: boolean;
  /** The searcher has an active SOS. */
  sos?: boolean;
  /** Present while searchers can be marked for a smart assignment. */
  selection?: Selection;
}

/** One searcher in the pool table (wireframe Cd08). The row opens the searcher; its other actions are the polygon cell, call and "⋯". */
export function SearcherRow({
  rowProps,
  participant: p,
  polygonName,
  polygons,
  advice,
  outside,
  sos,
  selection,
  onOpen,
  onShowOnMap,
  onAssign,
  onUnassign,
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
      {...rowProps}
      className={onOpen ? styles.openable : undefined}
      data-sos={sos || undefined}
      onClick={(event) => {
        if (onOpen && isRowClick(event)) onOpen(p.id);
      }}
    >
      {selection && (
        <td>
          <SelectBox id={p.id} name={p.name} selection={selection} />
        </td>
      )}
      <td>
        <span className={styles.who}>
          <CallsignChip callsign={p.callsign} state={sos ? 'sos' : p.status === 'available' ? 'waiting' : 'normal'} />
          <span className={styles.identity}>
            {name}
            <span className={[styles.num, styles.meta].join(' ')}>{formatPhone(p.phone)}</span>
            <ProfileBrief profile={p.fieldProfile} />
          </span>
        </span>
      </td>
      <td>
        <span className={styles.stack}>
          {sos && <span className={styles.sos}>SOS פעיל</span>}
          <span className={styles.badge}>{statusLabel(p)}</span>
        </span>
      </td>
      <td>
        <span className={styles.deviceInfo}>
          <PolygonCell
            participant={p}
            polygonName={polygonName}
            polygons={polygons}
            advice={advice}
            onAssign={onAssign}
            onUnassign={onUnassign}
          />
          {outside && <span className={styles.warning}>מחוץ לפוליגון</span>}
        </span>
      </td>
      <td>
        <DeviceCell participant={p} />
      </td>
      <td>
        <span className={styles.actions}>
          <CallButton phone={p.phone} name={p.name} display="icon" />
          <RowMenu participant={p} onOpen={onOpen} onShowOnMap={onShowOnMap} onEnd={onEnd} />
        </span>
      </td>
    </tr>
  );
}
