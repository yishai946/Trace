import type { CreateSosBody, Sos } from '@trace/schemas';
import type { CurrentFix } from '../../location/useCurrentFix';
import { formatTime } from '../../mission/missionArea';

function ownNewest(list: Sos[], participantId: string | undefined): Sos | null {
  if (!participantId) return null;
  return list.find((sos) => sos.sender.participantId === participantId) ?? null;
}

/** The searcher's own SOS that is still active. The list also holds SOS sent to them, which are not theirs to close. */
export function ownActiveSos(list: Sos[], participantId: string | undefined): Sos | null {
  const newest = ownNewest(list, participantId);
  return newest?.status === 'active' ? newest : null;
}

/** The searcher's newest own SOS when it is closed: the screen tells them how it ended. */
export function ownClosedSos(list: Sos[], participantId: string | undefined): Sos | null {
  const newest = ownNewest(list, participantId);
  return newest?.status === 'closed' ? newest : null;
}

/** What a send knew when it started: the SOS list as it was (undefined when not read yet), and the time. */
export interface SosSendAttempt {
  before: Sos[] | undefined;
  sentAt: number;
}

/**
 * Whether an SOS of the searcher's appeared since the send attempt, so the server got it although its answer was lost
 * (#1178). It goes by the ids known then, not by the clock: the phone's and the server's may differ. Only with no list to
 * compare with is the time used; a phone clock that is ahead then keeps "not delivered", the safe side.
 */
export function reachedServer(
  list: Sos[],
  participantId: string | undefined,
  { before, sentAt }: SosSendAttempt,
): boolean {
  const newest = ownNewest(list, participantId);
  if (!newest) return false;
  return before ? !before.some((sos) => sos.id === newest.id) : Date.parse(newest.activatedAt) >= sentAt;
}

/** How a closed SOS ended, as a sentence for its sender: closed by the commander, or cancelled by themselves, and when. */
export function endedSentence(sos: Sos | null): string | null {
  if (!sos?.closedAt) return null;
  const ending = sos.closedBy?.role === 'commander' ? 'נסגר על ידי המנהל' : 'בוטל על ידך';
  return `ה-SOS שהפעלת ${ending} ב-${formatTime(sos.closedAt)}.`;
}

/** The phone's fix as the SOS location; null when there is none, and the server uses the last known position. */
export function sosLocationOf(fix: CurrentFix | null): CreateSosBody['location'] {
  if (!fix) return null;
  return {
    position: { type: 'Point', coordinates: fix.position },
    recordedAt: new Date(fix.at).toISOString(),
    accuracy: fix.accuracy,
  };
}
