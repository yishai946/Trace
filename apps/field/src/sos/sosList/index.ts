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

/**
 * Whether the searcher's SOS is on the server although the send failed, so its answer was lost (#1178): their newest SOS
 * is active, or it is one that was not in `before`, the list as it was at send time. Ids decide, not clocks: the phone's
 * and the server's may differ. With no `before` a closed SOS proves nothing, so "not delivered" stays.
 */
export function reachedServer(list: Sos[], participantId: string | undefined, before: Sos[] | undefined): boolean {
  const newest = ownNewest(list, participantId);
  if (!newest) return false;
  return newest.status === 'active' || (before !== undefined && !before.some((sos) => sos.id === newest.id));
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
