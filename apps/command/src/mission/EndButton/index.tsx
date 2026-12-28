import type { Participant } from '@trace/schemas';
import { useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { EndConfirm } from '../EndConfirm';

/** "הוצא מהמסע" with its confirmation (UC-C18). Disabled without `onEnd`. */
export function EndButton({
  participant,
  onEnd,
  isDisabled = false,
}: {
  participant: Participant;
  onEnd?: (participantId: string) => void;
  isDisabled?: boolean;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button
        ref={triggerRef}
        variant="danger-outline"
        isDisabled={isDisabled || !onEnd}
        onPress={() => setConfirming(true)}
      >
        הוצא מהמסע…
      </Button>
      <EndConfirm
        participant={participant}
        triggerRef={triggerRef}
        isOpen={confirming}
        onOpenChange={setConfirming}
        onEnd={onEnd}
      />
    </>
  );
}
