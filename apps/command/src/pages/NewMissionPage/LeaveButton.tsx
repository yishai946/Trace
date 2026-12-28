import { useState } from 'react';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { BackIcon } from '../../components/icons';

interface LeaveButtonProps {
  /** Something was filled that leaving would delete, so it is asked about first. */
  confirm: boolean;
  onLeave: () => void;
}

/** The back arrow of the new-mission screen, back to the list of missions. */
export function LeaveButton({ confirm, onLeave }: LeaveButtonProps) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="icon" aria-label="חזרה לרשימת המסעות" onPress={() => (confirm ? setAsking(true) : onLeave())}>
        <BackIcon />
      </Button>
      {asking && (
        <ConfirmDialog
          title="לצאת בלי ליצור את המסע?"
          confirmLabel="צא ומחק"
          confirmVariant="danger"
          backLabel="המשך מילוי"
          onConfirm={onLeave}
          onBack={() => setAsking(false)}
        >
          הפרטים שמילאתם יימחקו.
        </ConfirmDialog>
      )}
    </>
  );
}
