import type { Mission, Sighting } from '@trace/schemas';
import { useEffect, useRef } from 'react';
import { usePhoneLayout } from '../../hooks/usePhoneLayout';
import type { MapFocus, PointTarget } from '../../map/MissionMap';
import { shownPoint } from './shownPoint';
import type { SightingRequest } from './useSightingRequest';
import type { usePolygonEdit } from './usePolygonEdit';
import type { useSightingPanel } from './useSightingPanel';

interface SlotSelectionInput {
  polygon: Pick<ReturnType<typeof usePolygonEdit>, 'select'>;
  sighting: Pick<ReturnType<typeof useSightingPanel>, 'show' | 'hide' | 'pin' | 'adding' | 'startAdd' | 'cancelAdd'>;
  onOpenReport: (id: string) => void;
  onSelectSearcher: (id: string | null) => void;
  sightings: Sighting[] | undefined;
  /** For its current LKP. */
  mission: Mission;
  /** Moves the map. */
  onPlaceFound: (focus: MapFocus) => void;
}

/**
 * What a click on the map opens in the end-side slot: the polygon Inspector, the LKP panel or a searcher's panel
 * share it, so opening one puts the others away.
 */
export function useSlotSelection(input: SlotSelectionInput) {
  const { polygon, sighting, onOpenReport, onSelectSearcher, sightings, mission, onPlaceFound } = input;
  const phone = usePhoneLayout();
  const selectPolygon = (polygonId: string | null) => {
    polygon.select(polygonId);
    onSelectSearcher(null);
    if (polygonId) sighting.hide();
  };
  const openLkpPanel = (sightingId: string | null) => {
    polygon.select(null);
    onSelectSearcher(null);
    sighting.show(sightingId);
  };
  const toggleAddSighting = () => {
    if (sighting.adding) return sighting.cancelAdd();
    startAddSighting();
  };
  /** Opens the add form from the "+" menu. */
  const startAddSighting = () => {
    polygon.select(null);
    onSelectSearcher(null);
    sighting.startAdd();
  };
  const selectPoint = (target: PointTarget) => {
    if (target.kind === 'report') return onOpenReport(target.id);
    if (target.kind === 'searcher') {
      polygon.select(null);
      sighting.hide();
      return onSelectSearcher(target.id);
    }
    openLkpPanel(target.kind === 'sighting' ? target.id : target.id === 'lkp' ? 'lkp' : null);
  };
  /** A point asked for before its sighting loaded: the map moves once it does. */
  const awaited = useRef<string | null>(null);
  const moveTo = (id: string) => {
    const center = shownPoint(id, sightings, mission.lkp);
    awaited.current = center ? null : id;
    if (center) onPlaceFound({ center });
  };
  useEffect(() => {
    if (awaited.current) moveTo(awaited.current);
  });
  /** A point picked in a list: the map moves to it and rings it. The phone's panel would cover it, so it closes. */
  const showPoint = (id: string) => {
    if (phone) {
      polygon.select(null);
      onSelectSearcher(null);
      sighting.pin(id);
    } else openLkpPanel(id);
    moveTo(id);
  };
  /** A request from outside the map: a list pick, or a notification, which opens the panel on the phone too. */
  const reveal = ({ id, fromList }: SightingRequest) => {
    if (fromList) return showPoint(id);
    openLkpPanel(id);
    moveTo(id);
  };
  return { selectPolygon, toggleAddSighting, startAddSighting, selectPoint, showPoint, reveal };
}
