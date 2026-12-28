import type { Participant } from '@trace/schemas';
import { ConfirmPopover, type ConfirmPopoverProps } from '../../components/ConfirmPopover';

/** The confirmation of taking a searcher off their polygon in the middle of a search (decision 136). */
export function UnassignConfirm({
  participant,
  onUnassign,
  ...anchor
}: Pick<ConfirmPopoverProps, 'triggerRef' | 'isOpen' | 'onOpenChange'> & {
  participant: Participant;
  onUnassign?: (participantId: string) => void;
}) {
  return (
    <ConfirmPopover
      {...anchor}
      label={`אישור הסרה של ${participant.name} מהאזור`}
      title={`להסיר את ${participant.name} מהאזור?`}
      detail="החיפוש הפעיל יסתיים."
      action="הסר מהאזור"
      onConfirm={() => onUnassign?.(participant.id)}
    />
  );
}
