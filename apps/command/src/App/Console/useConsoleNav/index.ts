import { useState } from 'react';
import type { SightingRequest } from '../../MissionWorkspace/useSightingRequest';
import type { SosRequest } from '../../../pages/TimelinePage/useSosRequest';
import type { MissionView } from '../../../mission/MissionNav';
import { consolePath, parseConsolePath } from '../../../navigation/consoleRoute';
import { currentUrl, goBack, navigate, openScreen, usePathname } from '../../../navigation/location';
import { setQueryParam, useQueryParam } from '../../../navigation/queryParams';
import type { NewAreaKind } from '../../MissionWorkspace/useNewAreaRequest';
import { useRequest } from './useRequest';

/**
 * The views opened from the mission navigation beside the pages: the join code (UC-C02), the
 * mission details (UC-C03) and the mission control (UC-C16). Each is a view of its own, so one is open at a time.
 */
export type ConsolePanel = Extract<MissionView, 'join' | 'details' | 'control'>;

const asPanel = (view: MissionView): ConsolePanel | null =>
  view === 'join' || view === 'details' || view === 'control' ? view : null;

/** The path of a view of the mission the address names now: a mission may have been opened a moment ago. */
const viewPath = (view: MissionView) =>
  consolePath({ missionId: parseConsolePath(currentUrl().pathname).missionId, view });

const setView = (view: MissionView) => openScreen(viewPath(view));

const setSelectedReportId = (id: string | null) => setQueryParam('report', id);
const setSelectedPolygonId = (id: string | null) => setQueryParam('polygon', id);
const setSelectedSearcherId = (id: string | null) => setQueryParam('searcher', id);

/** Opens the map with this selected, in place of whatever held the panel's slot. */
function selectOnMap(polygonId: string | null, searcherId: string | null) {
  setView('map');
  setSelectedPolygonId(polygonId);
  setSelectedSearcherId(searcherId);
}

/**
 * Where the commander is in the console: which mission, which of its views, and which panel is open over it. All of it
 * is in the address, apart from the one-off requests a page hands to the map.
 */
export function useConsoleNav() {
  const { missionId: openId, view } = parseConsolePath(usePathname());
  /** The report open in the Reports page; the alert and the map symbols open it. */
  const [selectedReportId] = useQueryParam('report');
  /** The polygon selected on the map (its Inspector is open); the search areas page opens it. */
  const [selectedPolygonId] = useQueryParam('polygon');
  /** The searcher whose panel is open over the map (UC-C10); the table and the map symbols open it. */
  const [selectedSearcherId] = useQueryParam('searcher');
  /** The search areas page asked to edit this polygon's boundary: the map starts the edit once, and clears it. */
  const [boundaryEditRequestId, setBoundaryEditRequestId] = useState<string | null>(null);
  /** The Sightings page asked to start adding a sighting: the map opens and its panel takes the request. */
  const [addSightingRequested, setAddSightingRequested] = useState(false);
  /** The search areas page asked for a new area: the map opens drawing one, or with the division into areas. */
  const newArea = useRequest<NewAreaKind>();
  /** A sighting to open on the map: a notification or an arrival asked for it, and the map's panel takes the request. */
  const [sightingRequest, setSightingRequest] = useState<SightingRequest | null>(null);

  /** A notification asked for one SOS's entry: the Timeline takes the request. */
  const sos = useRequest<SosRequest>();

  const panel = asPanel(view);
  const requestSighting = (request: SightingRequest) => {
    setSightingRequest(request);
    // A selected polygon or searcher would hold the panel's place: the sighting takes it.
    selectOnMap(null, null);
  };

  return {
    openId,
    panel,
    view,
    selectedReportId,
    addSightingRequested,
    sightingRequest,
    selectedSearcherId,
    selectedPolygonId,
    boundaryEditRequestId,
    newAreaRequest: newArea.value,
    clearNewAreaRequest: newArea.clear,
    /** Opens the map to draw a new area or to divide the search, with no panel in the way. */
    openNewArea: (kind: NewAreaKind) => {
      newArea.set(kind);
      selectOnMap(null, null);
    },
    setSelectedPolygonId,
    setSelectedSearcherId,
    setView,
    setSelectedReportId,
    /** Opens a mission on its map, or the mission list with `null`. */
    openMission: (id: string | null) => {
      // The mission list comes back as it was left.
      if (id) navigate(consolePath({ missionId: id, view: 'map' }));
      else openScreen('/');
      setBoundaryEditRequestId(null);
      newArea.clear();
      setAddSightingRequested(false);
      setSightingRequest(null);
      sos.clear();
    },
    /** Opens the panel in place of any other view, or closes it back to the map if it is the open one. */
    setPanelOpen: (target: ConsolePanel, open: boolean) => {
      if (open) setView(target);
      // Back, not a new entry, so the browser's back does not open again what was just closed.
      else if (parseConsolePath(currentUrl().pathname).view === target) goBack(viewPath('map'));
    },
    /** The alert opens the Timeline, which pins the active SOS. */
    openSos: () => setView('timeline'),
    /** Opens the Timeline on one SOS's entry, from its notification. */
    openSosEntry: (sosId: string) => {
      sos.set({ sosId });
      setView('timeline');
      // Here and not while the page renders: the list shows the SOS events whatever filter it had.
      setQueryParam('kind', 'sos');
    },
    sosRequest: sos.value,
    clearSosRequest: sos.clear,
    /** Shows a searcher's panel on the map, in place of an open polygon panel, which would hold its slot. */
    openSearcher: (id: string) => selectOnMap(null, id),
    /** Selects a polygon on the map, in place of an open searcher panel. */
    openPolygon: (id: string) => selectOnMap(id, null),
    /** Selects a polygon on the map and asks the map to start editing its boundary, from the search areas page. */
    openPolygonBoundary: (id: string) => {
      setBoundaryEditRequestId(id);
      selectOnMap(id, null);
    },
    clearBoundaryEditRequest: () => setBoundaryEditRequestId(null),
    /** Opens the map with the add-sighting form, from the Sightings page. */
    openAddSighting: () => {
      setAddSightingRequested(true);
      setView('map');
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
    openNotifications: () => setView('notifications'),
    closeNotifications: () => {
      if (parseConsolePath(currentUrl().pathname).view === 'notifications') goBack(viewPath('map'));
    },
    /** Goes back from a screen that was opened over another, to `fallback` when there is none under it. */
    back: (fallback: MissionView) => goBack(viewPath(fallback)),
    openReport: (id: string) => {
      setView('reports');
      // A filter left from before must not hide the report that was asked for.
      for (const filter of ['status', 'type', 'chip', 'show']) setQueryParam(filter, null);
      setSelectedReportId(id);
    },
  };
}

export type ConsoleNav = ReturnType<typeof useConsoleNav>;
