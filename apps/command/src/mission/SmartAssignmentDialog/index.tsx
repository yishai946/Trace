import type { AssignmentPlan } from '@trace/domain';
import type { MissionPolygon, Participant } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { ModalDialog } from '../../components/ModalDialog';
import { countOf } from '../../plural';
import { openAreas } from '../smartAssignment';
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
  const { plan, participants, polygons, saving = false, error, onApprove, onClose } = props;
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
  const moves = people.flatMap((p): Move[] => {
    const polygonId = choices.get(p.id);
    return polygonId && polygonId !== p.polygonId ? [{ participantId: p.id, polygonId }] : [];
  });
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? '';
  const noneReason = (id: string) => {
    const reason = plan.unassigned.find((row) => row.searcherId === id)?.reason;
    return reason && UNASSIGNED_TEXT[reason];
  };

  return (
    <ModalDialog isOpen title="שיבוץ חכם" isDismissable={false} onClose={onClose} modalClassName={styles.modal}>
      {plan.missing.length > 0 && <p className={styles.note}>{plan.missing.map((gap) => GAP_TEXT[gap]).join(' · ')}</p>}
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
          />
        ))}
      </ul>
      {plan.excluded.length > 0 && (
        <p className={styles.note}>
          לא נכללו: {plan.excluded.map((row) => `${nameOf(row.searcherId)} (${EXCLUDED_TEXT[row.reason]})`).join(', ')}
        </p>
      )}
      {plan.short.length > 0 && (
        <p className={styles.note}>
          {countOf(plan.short.length, 'אזור אחד נשאר', 'אזורים נשארים')} עם פחות אנשים מהנדרש.
        </p>
      )}
      <p className={styles.note}>מחפש שכבר משובץ יקבל בקשת העברה ויעבור רק אחרי אישורו.</p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <Button variant="primary" isDisabled={saving || moves.length === 0} onPress={() => onApprove(moves)}>
          {moves.length === 0 ? 'אין שינויים' : `אישור ושליחה (${moves.length})`}
        </Button>
        <Button onPress={onClose}>ביטול</Button>
      </div>
    </ModalDialog>
  );
}
