import type { Participant } from '@trace/schemas';
import { ConfirmPopover, type ConfirmPopoverProps } from '../../components/ConfirmPopover';

/** The confirmation of "הוצא מהמסע…" (UC-C18): the searcher leaves the activity. */
export function EndConfirm({
  participant,
  onEnd,
  ...anchor
}: Pick<ConfirmPopoverProps, 'triggerRef' | 'isOpen' | 'onOpenChange'> & {
  participant: Participant;
  onEnd?: (participantId: string) => void;
}) {
  return (
    <ConfirmPopover
      {...anchor}
      label={`אישור הוצאה של ${participant.name} מהמסע`}
      title={`להוציא את ${participant.name} מהמסע?`}
      detail="המשימה הפעילה תסתיים והשטח שכיסה יישמר. המחפש יוכל להצטרף שוב."
      action="הוצא מהמסע"
      onConfirm={() => onEnd?.(participant.id)}
    />
  );
}
