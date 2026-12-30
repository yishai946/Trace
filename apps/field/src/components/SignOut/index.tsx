import { useState } from 'react';
import { pendingCount } from '../../outbox';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { useSession } from '../../state/session';
import { Button } from '../Button';
import { SignOutDialog, type SignOutState } from './SignOutDialog';

/**
 * "יציאה מהחשבון" (wireframe Fm16), under "עוד" and in "המסעות שלי". Signing out forgets this searcher on the phone, so while they take part
 * in a mission it only explains that the activity is finished first: tracking and SOS go on. What the phone has not
 * sent yet is said before it is deleted.
 */
export function SignOut({ variant = 'secondary' }: { variant?: 'secondary' | 'ghost' }) {
  const active = useSession((s) => !!s.missionId && s.participation?.status !== 'ended');
  const [state, setState] = useState<SignOutState | null>(null);
  // A queue that cannot be read may hold reports: it is said as unsent rather than deleted without a word.
  const ask = async () => {
    if (active) return setState('active');
    // An SOS that was not delivered is kept outside the queue, and signing out forgets it too.
    if (useUndeliveredSos.getState().failure !== null) return setState('unsent');
    setState((await pendingCount().catch(() => 1)) > 0 ? 'unsent' : 'confirm');
  };

  return (
    <>
      <Button label="יציאה מהחשבון" icon="leave" variant={variant} block onPress={() => void ask()} />
      {state ? <SignOutDialog state={state} onClose={() => setState(null)} /> : null}
    </>
  );
}
