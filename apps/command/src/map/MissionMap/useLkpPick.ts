import type { MissionMapData } from '@trace/map';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useState, type RefObject } from 'react';
import { useLkpLabel } from './useLkpLabel';

/** The clicked last-seen point, by the id of its symbol (`lkp` is the current one), with whether it is a past one. */
export function pickedLkp(data: Pick<MissionMapData, 'lkp' | 'lkpHistory'>, id: string | null) {
  if (id === null) return null;
  if (id === data.lkp?.id) return { ...data.lkp, past: false };
  const past = data.lkpHistory.find((p) => p.id === id);
  return past ? { ...past, past: true } : null;
}

/**
 * The label of a last-seen point is written only for the one clicked. A click elsewhere, Escape, or closing the panel
 * that rings it, or ringing another point there, takes the label away. Returns what a map click reports its point to.
 */
export function useLkpPick(mapRef: RefObject<MapLibreMap | null>, ready: boolean, data: MissionMapData) {
  const [picked, pick] = useState<string | null>(null);
  const point = pickedLkp(data, picked);
  // The ring follows the point chosen in the panel: once it leaves the clicked point, so does the label.
  const ring = data.highlight?.join() ?? null;
  const [seenRing, setSeenRing] = useState(ring);
  if (ring !== seenRing) {
    setSeenRing(ring);
    if (ring === null || ring !== point?.position.join()) pick(null);
  }
  useEffect(() => {
    if (picked === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') pick(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [picked]);
  useLkpLabel(mapRef, ready, point);
  return pick;
}
