import type { Participant } from '@trace/schemas';
import { useRef, useState } from 'react';
import { Button, type ButtonProps } from '../../components/Button';
import { hasActiveSearch } from '../participantStatus';
import { UnassignConfirm } from '../UnassignConfirm';

/**
 * Takes a searcher off their polygon (decision 136): at once while they wait in it, after a confirmation in the middle
 * of a search. Disabled for a searcher who is offline mid-search (decision 86), or without `onUnassign`.
 */
export function UnassignButton({
  participant,
  onUnassign,
  isDisabled,
  ...button
}: Omit<ButtonProps, 'onPress' | 'ref'> & {
  participant: Participant;
  onUnassign?: (participantId: string) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button
        {...button}
        ref={triggerRef}
        isDisabled={isDisabled || !onUnassign || participant.offline}
        onPress={() => (hasActiveSearch(participant) ? setConfirming(true) : onUnassign?.(participant.id))}
      />
      <UnassignConfirm
        participant={participant}
        triggerRef={triggerRef}
        isOpen={confirming}
        onOpenChange={setConfirming}
        onUnassign={onUnassign}
      />
    </>
  );
}
