import type { Sos } from '@trace/schemas';
import { useEffect } from 'react';
import { create } from 'zustand';
import { useSession } from '../../state/session';
import type { SosSendFailure } from '../sendFailure';
import { ownActiveSos, reachedServer } from '../sosList';
import { useMissionSos } from '../useMissionSos';

/** Whose send it is: a failure never shows to the next searcher on this phone, or in another mission. */
export const sosAttemptKey = (missionId: string | null, participantId: string | undefined) =>
  `${missionId}:${participantId}`;

interface UndeliveredState {
  key: string | null;
  /** A send whose fate is unknown: it has not been answered, and no SOS of it was seen since. */
  unanswered: boolean;
  /** Why the last send was not delivered; null once it was, or once the searcher closed the message. */
  failure: SosSendFailure | null;
  /** The SOS list as it was when the last send started, to tell whether its lost answer did arrive (#1178). */
  before: Sos[] | undefined;
  start: (key: string, list: Sos[] | undefined) => void;
  fail: (key: string, failure: SosSendFailure) => void;
  delivered: (key: string) => void;
  dismiss: () => void;
}

/** Kept outside the SOS screen, so it is still said on every other screen and after returning (#1209). */
export const useUndeliveredStore = create<UndeliveredState>()((set) => ({
  key: null,
  unanswered: false,
  failure: null,
  before: undefined,
  start: (key, list) =>
    set((s) => {
      const same = s.key === key;
      // After an unanswered send, a closed SOS showing up may be that one's, so this send gets no list to compare with.
      const before = same && s.unanswered ? undefined : list;
      return { key, before, unanswered: true, failure: same ? s.failure : null };
    }),
  fail: (key, failure) => set((s) => (s.key === key && s.unanswered ? { failure } : s)),
  // By key: a late answer to another searcher's or mission's send must not clear this one.
  delivered: (key) => set((s) => (s.key === key ? { unanswered: false, failure: null, before: undefined } : s)),
  dismiss: () => set({ failure: null }),
}));

// Signing out forgets it, so it does not come back with the next sign-in.
useSession.subscribe((session) => {
  if (!session.token && useUndeliveredStore.getState().key) {
    useUndeliveredStore.setState(useUndeliveredStore.getInitialState());
  }
});

/**
 * The searcher's SOS that was not delivered, or null. It is dropped once their SOS shows up from the server: active, or one
 * that was not there when the send started.
 */
export function useUndeliveredSos(): SosSendFailure | null {
  const missionId = useSession((s) => s.missionId);
  const participantId = useSession((s) => s.participation?.id);
  const list = useMissionSos().data ?? [];
  const { key, unanswered, failure, before, delivered } = useUndeliveredStore();
  const ownKey = sosAttemptKey(missionId, participantId);
  const mine = key === ownKey;
  const arrived =
    mine && (ownActiveSos(list, participantId) !== null || (unanswered && reachedServer(list, participantId, before)));
  useEffect(() => {
    if (arrived && unanswered) delivered(ownKey);
  }, [arrived, unanswered, delivered, ownKey]);
  return mine && !arrived ? failure : null;
}
