import { useState } from 'react';
import { readOpenMission, writeOpenMission } from '../openMissionMemory';
import type { SightingRequest } from '../../MissionWorkspace/useSightingRequest';
import type { MissionView } from '../../../mission/MissionNav';

/**
 * The views opened from the mission navigation beside the pages: the join code (UC-C02), the
 * mission details (UC-C03) and the mission control (UC-C16). Each is a view of its own, so one is open at a time.
 */
export type ConsolePanel = Extract<MissionView, 'join' | 'details' | 'control'>;

const asPanel = (view: MissionView): ConsolePanel | null =>
  view === 'join' || view === 'details' || view === 'control' ? view : null;

/** Where the commander is in the console: which mission, which of its views, and which panel is open over it. */
export function useConsoleNav(userId = '') {
  // A refresh keeps the mission open; the console clears it if the mission can no longer be opened.
  const [openId, setOpenIdState] = useState<string | null>(() => readOpenMission(userId));
  const setOpenId = (id: string | null) => {
    setOpenIdState(id);
    writeOpenMission(userId, id);
  };
  const [creating, setCreating] = useState(false);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);
  /** The live map or one of the pages. The Timeline is also open for an ended mission, read-only (UC-C19). */
  const [view, setViewState] = useState<MissionView>('map');
  /** The view the notifications were opened over: closing them goes back to it. */
  const [underNotifications, setUnderNotifications] = useState<MissionView>('map');
  /** The report open in the Reports page; the alert and the map symbols open it. */
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  /** The polygon selected on the map (its Inspector is open); the search areas page opens it. */
  const [selectedPolygonId, setSelectedPolygonId] = useState<string | null>(null);
  /** The search areas page asked to edit this polygon's boundary: the map starts the edit once, and clears it. */
  const [boundaryEditRequestId, setBoundaryEditRequestId] = useState<string | null>(null);
  /** The searcher whose panel is open over the map (UC-C10); the table and the map symbols open it. */
  const [selectedSearcherId, setSelectedSearcherId] = useState<string | null>(null);

  /** The Sightings page asked to start adding a sighting: the map opens and its panel takes the request. */
  const [addSightingRequested, setAddSightingRequested] = useState(false);
  /** A sighting to open on the map: a notification or an arrival asked for it, and the map's panel takes the request. */
  const [sightingRequest, setSightingRequest] = useState<SightingRequest | null>(null);

  const setView = setViewState;
  const panel = asPanel(view);
  const requestSighting = (request: SightingRequest) => {
    setSightingRequest(request);
    // A selected polygon or searcher would hold the panel's place: the sighting takes it.
    setSelectedPolygonId(null);
    setSelectedSearcherId(null);
    setViewState('map');
  };

  return {
    openId,
    creating,
    panel,
    createdNotice,
    view,
    selectedReportId,
    addSightingRequested,
    sightingRequest,
    selectedSearcherId,
    selectedPolygonId,
    boundaryEditRequestId,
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
      setBoundaryEditRequestId(null);
      setAddSightingRequested(false);
      setSightingRequest(null);
      setCreatedNotice(null);
    },
    /** A mission just created opens with its join code showing (UC-C02 step 4). */
    openCreated: (id: string, notice: string | null) => {
      setCreating(false);
      setOpenId(id);
      setViewState('join');
      setCreatedNotice(notice);
    },
    /** Opens the panel in place of any other view, or closes it back to the map if it is the open one. */
    setPanelOpen: (target: ConsolePanel, open: boolean) =>
      setViewState((current) => (open ? target : current === target ? 'map' : current)),
    /** The alert opens the SOS page, or the SOS screen on the phone. */
    openSos: () => setView('sos'),
    /** Shows a searcher's panel on the map, in place of an open polygon panel, which would hold its slot. */
    openSearcher: (id: string) => {
      setSelectedSearcherId(id);
      setSelectedPolygonId(null);
      setView('map');
    },
    /** Selects a polygon on the map, in place of an open searcher panel. */
    openPolygon: (id: string) => {
      setSelectedPolygonId(id);
      setSelectedSearcherId(null);
      setView('map');
    },
    /** Selects a polygon on the map and asks the map to start editing its boundary, from the search areas page. */
    openPolygonBoundary: (id: string) => {
      setSelectedPolygonId(id);
      setSelectedSearcherId(null);
      setBoundaryEditRequestId(id);
      setView('map');
    },
    clearBoundaryEditRequest: () => setBoundaryEditRequestId(null),
    /** Opens the map with the add-sighting form, from the Sightings page. */
    openAddSighting: () => {
      setAddSightingRequested(true);
      setViewState('map');
    },
    clearAddSightingRequest: () => setAddSightingRequested(false),
    /** Opens the map with the sighting open in the sightings panel. */
    openSighting: (id: string) => requestSighting({ id, fromList: false }),
    /** Shows a point picked in the sightings list: a sighting, or the current LKP (`lkp`). */
    showOnMap: (id: string) => requestSighting({ id, fromList: true }),
    clearSightingRequest: () => setSightingRequest(null),
    /** Opens the mission control, where the commander verifies and ends the mission (UC-C16). */
    openControl: () => setView('control'),
    /** The bell opens the notifications page, or the notifications screen on the phone. */
    openNotifications: () => {
      if (view !== 'notifications') setUnderNotifications(view);
      setViewState('notifications');
    },
    closeNotifications: () => setViewState((current) => (current === 'notifications' ? underNotifications : current)),
    openReport: (id: string) => {
      setSelectedReportId(id);
      setView('reports');
    },
  };
}

export type ConsoleNav = ReturnType<typeof useConsoleNav>;
