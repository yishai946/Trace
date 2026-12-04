import { useMemo } from 'react';
import type { MissionView } from '../../mission/MissionNav';
import {
  useLkps,
  useMessages,
  useParticipants,
  usePolygons,
  useReports,
  useSightings,
  useSosList,
  useTimeline,
} from '../../mission/missionQueries';
import { withSignsOfLife } from '../../mission/signsOfLife';

/**
 * Everything the open mission's screens read. It is fetched here, once, so moving between the views does not fetch it
 * again. The messages load when their view first opens.
 */
export function useMissionData(missionId: string | undefined, view: MissionView) {
  const participants = useParticipants(missionId);
  const reports = useReports(missionId);
  const sos = useSosList(missionId);
  const searchers = useMemo(
    () => participants.data && withSignsOfLife(participants.data, reports.data ?? [], sos.data ?? []),
    [participants.data, reports.data, sos.data],
  );
  return {
    polygons: usePolygons(missionId),
    // A report or an SOS of a searcher counts as an update of theirs (UC-S04), so every screen reads the same time.
    participants: { ...participants, data: searchers },
    sightings: useSightings(missionId),
    lkps: useLkps(missionId),
    // Always loaded: the Timeline view and the details list it, and the out-of-polygon warning (UC-S04) reads it.
    timeline: useTimeline(missionId),
    messages: useMessages(view === 'messages' ? missionId : undefined),
    // Always loaded: the map draws them, the navigation counts the New ones and the alert needs the located one.
    reports,
    // Always loaded: the alert, the map marker and the navigation count read it from any view, and it survives a reload.
    sos,
  };
}

export type MissionData = ReturnType<typeof useMissionData>;
