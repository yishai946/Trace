import { create } from 'zustand';

interface LocationSentState {
  /** When the newest location the server took in this search was recorded; null until the first one. */
  at: number | null;
}

/** For the line on the map that says whether the searcher's location reaches the commander (#1138). */
export const useLocationSent = create<LocationSentState>()(() => ({ at: null }));

/** The server took a location recorded at this time. An older one, sent late after a disconnection, changes nothing. */
export function noteLocationSent(recordedAt: number): void {
  useLocationSent.setState(({ at }) => ({ at: Math.max(at ?? recordedAt, recordedAt) }));
}

/** A new search, or none: what an earlier one sent says nothing about it. */
export function forgetLocationSent(): void {
  useLocationSent.setState({ at: null });
}
