import { create } from 'zustand';
import { loadSavedSos, saveSos, type SavedSos } from '../../state/savedSos';
import type { SosSendFailure } from '../sendFailure';

interface UndeliveredSos extends Omit<SavedSos, 'key'> {
  key: string | null;
  start: (key: string, listIds: string[] | undefined) => void;
  fail: (key: string, failure: SosSendFailure) => void;
  delivered: (key: string) => void;
  /** The searcher needs no help any more. */
  dismiss: () => void;
  /** Reads what was kept before a restart; a send made meanwhile wins. */
  restore: () => Promise<void>;
}

const NOTHING = { key: null, failure: null, pending: false, unanswered: false, before: undefined };

/**
 * The searcher's SOS that was not delivered. It is kept outside the SOS screen, so the other screens say it too (#1209),
 * and on the device, so it is still said after a restart (#1222).
 */
export const useUndeliveredSos = create<UndeliveredSos>()((set, get) => ({
  ...NOTHING,
  start: (key, listIds) =>
    set((s) => {
      const same = s.key === key;
      // After an unanswered send, a closed SOS showing up may be that one's, so this send gets no list to compare with.
      const before = same && s.unanswered ? undefined : listIds;
      return { key, before, pending: true, unanswered: true, failure: same ? s.failure : null };
    }),
  fail: (key, failure) => set((s) => (s.key === key && s.unanswered ? { failure, pending: false } : s)),
  // By key: a late answer to another participation's send must not clear this one.
  delivered: (key) => set((s) => (s.key === key ? NOTHING : s)),
  dismiss: () => set({ failure: null, pending: false }),
  restore: async () => {
    const saved = await loadSavedSos();
    if (!saved || get().key !== null) return;
    // The app closed before an answer came: it is not known to have arrived, so it is said as not delivered.
    const failure = saved.pending ? (saved.failure ?? 'offline') : saved.failure;
    set({ ...saved, failure, pending: false });
  },
}));

useUndeliveredSos.subscribe(({ key, failure, pending, unanswered, before }) => {
  const keep = key !== null && (failure !== null || pending || unanswered);
  void saveSos(keep ? { key, failure, pending, unanswered, before } : null);
});
