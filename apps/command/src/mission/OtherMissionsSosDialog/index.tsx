import type { Sos } from '@trace/schemas';
import { SosDialog } from '../SosDialog';
import { useSeenIds } from '../seenIds';

export interface OtherMissionsSosDialogProps {
  /** The active SOS of missions that are not on screen. Undefined while they load or when they could not be loaded. */
  sos: Sos[] | undefined;
  /** Mission names by id, to say which mission the SOS is in. */
  missionNames: Readonly<Record<string, string>>;
  /** Opens that mission on its SOS screen. */
  onOpen: (missionId: string) => void;
}

/**
 * The window of `SosDialog` for an SOS in a mission the commander is not looking at, on the mission list or in another
 * mission (UC-C14): one mission at a time, the next one after it is acknowledged. What was acknowledged is kept on the server and
 * shared with the mission's own dialog, so opening the mission does not ask again.
 */
export function OtherMissionsSosDialog({ sos, missionNames, onOpen }: OtherMissionsSosDialogProps) {
  // Read only: acknowledging is stored by the `SosDialog` inside, which knows the mission.
  const acknowledged = useSeenIds('sos_ack', undefined);
  const waiting = acknowledged.ready
    ? (sos ?? []).filter((s) => s.status === 'active' && !acknowledged.ids.has(s.id))
    : [];
  const first = waiting[0];
  if (!first) return null;
  return (
    <SosDialog
      key={first.missionId}
      missionId={first.missionId}
      sos={waiting.filter((s) => s.missionId === first.missionId)}
      missionName={missionNames[first.missionId]}
      onOpen={() => onOpen(first.missionId)}
    />
  );
}
