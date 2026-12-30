import { useState } from 'react';
import { pendingCount } from '../../outbox';
import { useSession } from '../../state/session';
import { Button } from '../Button';
import { SignOutDialog, type SignOutState } from './SignOutDialog';

/**
 * "התנתקות", under "עוד" and in "המסעות שלי". Signing out forgets this searcher on the phone, so while they take part
 * in a mission it only explains that the activity is finished first: tracking and SOS go on. What the phone has not
 * sent yet is said before it is deleted.
 */
export function SignOut({ variant = 'secondary' }: { variant?: 'secondary' | 'ghost' }) {
  const active = useSession((s) => !!s.missionId && s.participation?.status !== 'ended');
  const [state, setState] = useState<SignOutState | null>(null);
  // A queue that cannot be read may hold reports: it is said as unsent rather than deleted without a word.
  const ask = async () =>
    setState(active ? 'active' : (await pendingCount().catch(() => 1)) > 0 ? 'unsent' : 'confirm');

  return (
    <>
      <Button label="התנתקות" icon="leave" variant={variant} block onPress={() => void ask()} />
      {state ? <SignOutDialog state={state} onClose={() => setState(null)} /> : null}
    </>
  );
}
