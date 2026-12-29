import { create } from 'zustand';

interface LocationSentState {
  /** When the server last took location points from this phone, since the app started; null before that. */
  at: number | null;
}

/** For the line on the map that says whether the searcher's location reaches the commander. */
export const useLocationSent = create<LocationSentState>()(() => ({ at: null }));

export function noteLocationSent(): void {
  useLocationSent.setState({ at: Date.now() });
}
