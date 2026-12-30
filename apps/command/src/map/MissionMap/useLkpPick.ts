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
 * that rings it takes the label away. Returns what a map click reports its point to.
 */
export function useLkpPick(mapRef: RefObject<MapLibreMap | null>, ready: boolean, data: MissionMapData) {
  const [picked, pick] = useState<string | null>(null);
  const ringed = !!data.highlight;
  const [wasRinged, setWasRinged] = useState(ringed);
  if (ringed !== wasRinged) {
    setWasRinged(ringed);
    if (!ringed) pick(null);
  }
  useEffect(() => {
    if (picked === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') pick(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [picked]);
  useLkpLabel(mapRef, ready, pickedLkp(data, picked));
  return pick;
}
