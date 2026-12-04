import { isCriticalReport } from '@trace/domain';
import type { Report, ReportType, Sighting } from '@trace/schemas';

/** A report or a sighting the commander has not looked at yet. */
export interface Arrival {
  kind: 'report' | 'sighting';
  id: string;
  /** When it reached TRACE (ISO). */
  at: string;
  /** The report's category, or a sighting of the missing person. */
  what: ReportType | 'sighting';
  by: { name: string; callsign: number | null };
  /** A located report has its own critical alert, so the arrival banner skips it. */
  critical: boolean;
  /** What the searcher wrote, if anything. */
  text: string | null;
  position: [number, number];
}

/**
 * What came in that the commander has not seen (UC-C11, UC-C04): the New reports and the searchers' sightings that
 * are not in `seen`, newest first. The commander's own sightings are not news to them.
 */
export function arrivalsOf({
  reports,
  sightings,
  seen,
}: {
  reports: Report[];
  sightings: Sighting[];
  seen: ReadonlySet<string>;
}): Arrival[] {
  const fromReports = reports
    .filter((r) => r.status === 'new' && r.reportedBy.role !== 'commander' && !seen.has(r.id))
    .map((r): Arrival => ({
      kind: 'report',
      id: r.id,
      at: r.createdAt,
      what: r.type,
      by: r.reportedBy,
      critical: isCriticalReport(r),
      text: r.text,
      position: r.position.coordinates,
    }));
  const fromSightings = sightings
    .filter((s) => s.reportedBy.role !== 'commander' && !seen.has(s.id))
    .map((s): Arrival => ({
      kind: 'sighting',
      id: s.id,
      at: s.createdAt,
      what: 'sighting',
      by: s.reportedBy,
      critical: false,
      text: s.description,
      position: s.position.coordinates,
    }));
  return [...fromReports, ...fromSightings].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
