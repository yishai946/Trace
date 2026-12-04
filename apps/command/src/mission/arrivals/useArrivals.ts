import type { Report, Sighting } from '@trace/schemas';
import { useEffect, useMemo, useRef } from 'react';
import { arrivalsOf } from '.';
import { useStoredIds } from '../storedIds/useStoredIds';

interface Input {
  missionId: string | undefined;
  /** Undefined while they load. */
  reports: Report[] | undefined;
  sightings: Sighting[] | undefined;
  /** The Reports view is open: every report in it counts as seen, also the ones that arrive while it is. */
  viewingReports: boolean;
  /** The map view (the phone's map) is open: opening it is how the sightings on it are seen. */
  viewingMap: boolean;
}

/**
 * What is new to the commander: reports and searchers' sightings they have not seen. The count on "דיווחים" and the
 * banner read it. A report is seen once the Reports view shows it, the sightings once the map view is opened, and
 * closing the banner marks what it showed.
 */
export function useArrivals({ missionId, reports, sightings, viewingReports, viewingMap }: Input) {
  const { ids: seen, add: markSeen } = useStoredIds('seen', missionId);

  // Viewing the Reports view is how a report is seen: this synchronizes the stored record with what is on screen.
  useEffect(() => {
    if (viewingReports && reports) markSeen(reports.map((r) => r.id));
  }, [viewingReports, reports, markSeen]);

  // Opening the map view marks the sightings that are waiting; one that arrives while it stays open keeps its banner.
  const wasOnMap = useRef(viewingMap);
  useEffect(() => {
    if (viewingMap && !wasOnMap.current && sightings) markSeen(sightings.map((s) => s.id));
    wasOnMap.current = viewingMap;
  }, [viewingMap, sightings, markSeen]);

  const arrivals = useMemo(
    () => arrivalsOf({ reports: reports ?? [], sightings: sightings ?? [], seen }),
    [reports, sightings, seen],
  );
  const banner = arrivals.filter((a) => !a.critical);
  return {
    unseenReports: arrivals.filter((a) => a.kind === 'report').length,
    unseenSightings: arrivals.filter((a) => a.kind === 'sighting').length,
    /** What the banner shows, newest first. */
    banner,
    markSeen,
    dismiss: () => markSeen(banner.map((a) => a.id)),
  };
}
