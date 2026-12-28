import type { LngLat } from '@trace/geo';
import { create } from 'zustand';

/** Where the map is asked to look, with a counter so asking for the same place twice moves it twice. */
interface MapFocusState {
  target: { point: LngLat; seq: number } | null;
  focus: (point: LngLat) => void;
}

/** How close the camera goes to a point it was asked to show. */
export const FOCUS_ZOOM = 17;

/**
 * A way for a card over the map to ask the camera to show a point (#1032), e.g. the nearest point of the route. The
 * map reads it; nothing is drawn between the searcher and the point.
 */
export const useMapFocus = create<MapFocusState>((set) => ({
  target: null,
  focus: (point) => set((s) => ({ target: { point, seq: (s.target?.seq ?? 0) + 1 } })),
}));
