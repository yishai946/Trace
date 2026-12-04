import type { Report, Sighting } from '@trace/schemas';
import { useEffect, useMemo, useState } from 'react';
import { arrivalsOf } from '.';
import { useStoredIds } from '../storedIds/useStoredIds';

interface Input {
  missionId: string | undefined;
  /** Undefined while they load. */
  reports: Report[] | undefined;
  sightings: Sighting[] | undefined;
  /** The Reports view is open: every report in it counts as seen, also the ones that arrive while it is. */
  viewingReports: boolean;
}

/**
 * What is new to the commander: reports and searchers' sightings they have not seen. The count on "דיווחים" and the
 * banner read it. A report is seen once the Reports view shows it; the banner can be closed without that.
 */
export function useArrivals({ missionId, reports, sightings, viewingReports }: Input) {
  const { ids: seen, add: markSeen } = useStoredIds('seen', missionId);
  // The commander closed the banner at this instant: only newer arrivals show it again (this visit only).
  const [closedAt, setClosedAt] = useState(0);

  // Viewing the Reports view is how a report is seen: this synchronizes the stored record with what is on screen.
  useEffect(() => {
    if (viewingReports && reports) markSeen(reports.map((r) => r.id));
  }, [viewingReports, reports, markSeen]);

  const arrivals = useMemo(
    () => arrivalsOf({ reports: reports ?? [], sightings: sightings ?? [], seen }),
    [reports, sightings, seen],
  );
  return {
    unseenReports: arrivals.filter((a) => a.kind === 'report').length,
    unseenSightings: arrivals.filter((a) => a.kind === 'sighting').length,
    /** What the banner shows: the arrivals newer than the last time it was closed, newest first. */
    banner: arrivals.filter((a) => !a.critical && Date.parse(a.at) > closedAt),
    markSeen,
    dismiss: () => setClosedAt(Math.max(0, ...arrivals.map((a) => Date.parse(a.at)))),
  };
}
