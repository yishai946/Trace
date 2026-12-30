import type { AssignmentPlan } from '@trace/domain';
import type { MissionPolygon, Participant, PolygonTerrain, Sos } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { ModalDialog } from '../../components/ModalDialog';
import { countOf } from '../../plural';
import { openAreas } from '../smartAssignment';
import { aloneOnSteep, MAX_MOVES, staleReason } from '../smartAssignment/review';
import { searcherWarnings } from './searcherWarnings';
import { PlanRow } from './PlanRow';
import styles from './SmartAssignmentDialog.module.css';
import { EXCLUDED_TEXT, GAP_TEXT, UNASSIGNED_TEXT } from './text';

export interface Move {
  participantId: string;
  polygonId: string;
}

export interface SmartAssignmentDialogProps {
  plan: AssignmentPlan;
  participants: readonly Participant[];
  polygons: readonly MissionPolygon[];
  /** The mission's SOS calls, live: a searcher who called since the proposal is not sent. */
  sos?: readonly Sos[];
  terrain?: readonly PolygonTerrain[];
  /** Saving is not possible now: no connection, or the mission is not running. */
  disabled?: boolean;
  /** The approval is being saved. */
  saving?: boolean;
  /** The last save failed, in words. */
  error?: string | null;
  onApprove: (moves: Move[]) => void;
  onClose: () => void;
}

/**
 * The proposed assignment (UC-C32): a line a searcher with their area and why, which the commander changes or leaves
 * out, and one approval. Nothing is sent before it. Only the list scrolls, when it is long.
 */
export function SmartAssignmentDialog(props: SmartAssignmentDialogProps) {
  const { plan, participants, polygons, sos = [], terrain, saving = false, disabled, error } = props;
  const { onApprove, onClose } = props;
  // Where everyone was when the proposal was made: only a change from that is sent, never a silent move back.
  const [from] = useState(() => new Map(participants.map((p) => [p.id, p.polygonId])));
  const [choices, setChoices] = useState<ReadonlyMap<string, string>>(
    () => new Map(plan.lines.map((line) => [line.searcherId, line.areaId])),
  );
  const areas = openAreas(polygons);
  const excluded = new Set(plan.excluded.map((row) => row.searcherId));
  const planned = new Set([...plan.lines, ...plan.unassigned].map((row) => row.searcherId));
  // Those the plan moves or assigns first, then those it leaves as they are; the order holds while lines are edited.
  const changed = new Set(plan.lines.filter((line) => line.kind !== 'stay').map((line) => line.searcherId));
  const people = participants
    .filter((p) => planned.has(p.id) && !excluded.has(p.id))
    .sort((a, b) => Number(changed.has(b.id)) - Number(changed.has(a.id)) || a.callsign - b.callsign);
  const stale = new Map<string, string>();
  const moves = people.flatMap((participant): Move[] => {
    const polygonId = choices.get(participant.id);
    const plannedFrom = from.get(participant.id) ?? null;
    if (!polygonId || polygonId === plannedFrom) return [];
    const reason = staleReason({ participant, plannedFrom, areaId: polygonId, areas, sos });
    if (reason) stale.set(participant.id, reason);
    return reason ? [] : [{ participantId: participant.id, polygonId }];
  });
  const alone = aloneOnSteep(participants, choices, terrain);
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? '';
  const noneReason = (id: string) => {
    const reason = plan.unassigned.find((row) => row.searcherId === id)?.reason;
    return reason && UNASSIGNED_TEXT[reason];
  };

  return (
    <ModalDialog isOpen title="שיבוץ חכם" isDismissable={false} onClose={onClose} modalClassName={styles.modal}>
      <div className={styles.scroll}>
        {plan.missing.length > 0 && (
          <p className={styles.note}>{plan.missing.map((gap) => GAP_TEXT[gap]).join(' · ')}</p>
        )}
        <ul className={styles.list} aria-label="הצעת השיבוץ">
          {people.map((participant) => (
            <PlanRow
              key={participant.id}
              participant={participant}
              areas={areas}
              line={plan.lines.find((line) => line.searcherId === participant.id)}
              noneReason={noneReason(participant.id)}
              value={choices.get(participant.id) ?? ''}
              onChange={(areaId) => setChoices((current) => new Map(current).set(participant.id, areaId))}
              stale={stale.get(participant.id) ?? null}
              alone={alone.has(participant.id)}
              warnings={searcherWarnings(plan, participant)}
            />
          ))}
        </ul>
        {plan.excluded.length > 0 && (
          <p className={styles.note}>
            לא נכללו:{' '}
            {plan.excluded.map((row) => `${nameOf(row.searcherId)} (${EXCLUDED_TEXT[row.reason]})`).join(', ')}
          </p>
        )}
        {/* As proposed: the count does not follow later edits. */}
        {plan.short.length > 0 && (
          <p className={styles.note}>
            {countOf(plan.short.length, 'אזור אחד נשאר', 'אזורים נשארים')} בהצעה עם פחות אנשים מהנדרש.
          </p>
        )}
      </div>
      {moves.length > MAX_MOVES && (
        <p className={styles.error} role="alert">
          אפשר לשלוח עד {MAX_MOVES} שינויים בבת אחת.
        </p>
      )}
      <p className={styles.note}>מחפש שכבר משובץ יקבל בקשת העברה ויעבור רק אחרי אישורו.</p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <Button
          variant="primary"
          isDisabled={saving || disabled || moves.length === 0 || moves.length > MAX_MOVES}
          onPress={() => onApprove(moves)}
        >
          {moves.length === 0 ? 'אין שינויים' : `אישור ושליחה (${moves.length})`}
        </Button>
        <Button isDisabled={saving} onPress={onClose}>
          ביטול
        </Button>
      </div>
    </ModalDialog>
  );
}
