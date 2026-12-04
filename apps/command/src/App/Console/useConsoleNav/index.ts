import { useState } from 'react';
import type { MissionView } from '../../../mission/MissionNav';

/**
 * The panels opened from the app bar: the join code (UC-C02), the rally point (UC-C05) the mission details
 * (UC-C03) and the mission control (UC-C16). They share one corner, and the details cover the map, so only one is open at a time.
 */
export type ConsolePanel = 'join' | 'rally' | 'details' | 'control';

/** Where the commander is in the console: which mission, which of its views, and which panel is open over it. */
export function useConsoleNav() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [panel, setPanel] = useState<ConsolePanel | null>(null);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);
  /** The live map or one of the pages. The Timeline is also open for an ended mission, read-only (UC-C19). */
  const [view, setViewState] = useState<MissionView>('map');
  /** The report open in the Reports page; the alert and the map symbols open it. */
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  /** The polygon selected on the map (its Inspector is open); the search areas page opens it. */
  const [selectedPolygonId, setSelectedPolygonId] = useState<string | null>(null);
  /** The searcher whose panel is open over the map (UC-C10); the table and the map symbols open it. */
  const [selectedSearcherId, setSelectedSearcherId] = useState<string | null>(null);

  /** The map's panels float over the map only: a page replaces them, so they would cover it (wireframes Cd13, Cd14). */
  const setView = (next: MissionView) => {
    setViewState(next);
    if (next !== 'map') setPanel((current) => (current === 'details' ? current : null));
  };

  return {
    openId,
    creating,
    panel,
    createdNotice,
    view,
    selectedReportId,
    selectedSearcherId,
    selectedPolygonId,
    setSelectedPolygonId,
    setSelectedSearcherId,
    setView,
    setSelectedReportId,
    setCreating,
    /** Opens a mission on its map, or the mission list with `null`. */
    openMission: (id: string | null) => {
      setOpenId(id);
      setViewState('map');
      setSelectedReportId(null);
      setSelectedSearcherId(null);
      setSelectedPolygonId(null);
      setPanel(null);
      setCreatedNotice(null);
    },
    /** A mission just created opens with its join code showing (UC-C02 step 4). */
    openCreated: (id: string, notice: string | null) => {
      setCreating(false);
      setOpenId(id);
      setPanel('join');
      setCreatedNotice(notice);
    },
    /** Opens the panel or closes it. The map panels float over the map, so opening one from a page shows the map. */
    togglePanel: (target: ConsolePanel) => {
      if (panel !== target && target !== 'details') setViewState('map');
      setPanel(panel === target ? null : target);
    },
    /** Opens the panel in place of any other, or closes it if it is the open one. */
    setPanelOpen: (target: ConsolePanel, open: boolean) =>
      setPanel((current) => (open ? target : current === target ? null : current)),
    /** The alert opens the SOS page, or the SOS screen on the phone. */
    openSos: () => setView('sos'),
    /** Shows a searcher's panel on the map. */
    openSearcher: (id: string) => {
      setSelectedSearcherId(id);
      setView('map');
    },
    /** Selects a polygon on the map, in place of an open searcher panel. */
    openPolygon: (id: string) => {
      setSelectedPolygonId(id);
      setSelectedSearcherId(null);
      setView('map');
    },
    /** Opens the mission control over the map, where the commander verifies and ends the mission (UC-C16). */
    openControl: () => {
      setView('map');
      setPanel('control');
    },
    openReport: (id: string) => {
      setSelectedReportId(id);
      setView('reports');
    },
  };
}

export type ConsoleNav = ReturnType<typeof useConsoleNav>;
