import type { Mission, Sighting } from '@trace/schemas';
import type { MapFocus, PointTarget } from '../../map/MissionMap';
import { shownPoint } from './shownPoint';
import type { usePolygonEdit } from './usePolygonEdit';
import type { useSightingPanel } from './useSightingPanel';

interface SlotSelectionInput {
  polygon: ReturnType<typeof usePolygonEdit>;
  sighting: ReturnType<typeof useSightingPanel>;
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
    openLkpPanel(target.kind === 'sighting' ? target.id : null);
  };
  /** A sighting or the current LKP chosen in a list or a notification: the panel marks it and the map moves to it. */
  const showPoint = (id: string) => {
    openLkpPanel(id);
    const center = shownPoint(id, sightings, mission.lkp);
    if (center) onPlaceFound({ center });
  };
  return { selectPolygon, toggleAddSighting, startAddSighting, selectPoint, showPoint };
}
