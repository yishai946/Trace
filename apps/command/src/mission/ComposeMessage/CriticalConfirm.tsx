import { ConfirmDialog } from '../../components/ConfirmDialog';
import { sendLabel } from '../messageView';

interface CriticalConfirmProps {
  /** How many searchers will get the message. */
  count: number;
  disabled: boolean;
  onConfirm: () => void;
  onBack: () => void;
}

/** Asked before a critical message goes out: every recipient must acknowledge it (decision 27). */
export function CriticalConfirm({ count, disabled, onConfirm, onBack }: CriticalConfirmProps) {
  return (
    <ConfirmDialog
      title="לשלוח הודעה קריטית?"
      confirmLabel={sendLabel(count)}
      confirmDisabled={disabled}
      backLabel="חזרה"
      onConfirm={onConfirm}
      onBack={onBack}
    >
      כל נמען יידרש לאשר שקרא. אי אפשר לבטל הודעה שנשלחה.
    </ConfirmDialog>
  );
}
