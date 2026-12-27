import type { MissionStatus } from '../mission';

/** What the statistics need of one mission (UC-C30). Nothing about the missing person but the category. */
export interface MissionStatRow {
  status: MissionStatus;
  createdAt: Date;
  endedAt: Date | null;
  searcherCount: number;
  /** Percent, or null while no polygon has one. */
  coverage: number | null;
  /** The LPB category of the missing person, or null while unknown. */
  lpbCategory: string | null;
  sosCount: number;
}

export interface MissionSummary {
  total: number;
  byStatus: Record<MissionStatus, number>;
  /** Average minutes from opening to ending, over the missions that ended; null when none did. */
  averageDurationMinutes: number | null;
  /** Average searchers per mission; null without missions. */
  averageSearchers: number | null;
  /** Average of the missions' coverage (percent) that have one; null when none does. */
  averageCoverage: number | null;
  sosAlerts: number;
  /** How many missions per category, the most common first; `category` null is "unknown". */
  categories: Array<{ category: string | null; count: number }>;
}

const average = (values: number[]): number | null =>
  values.length === 0 ? null : Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;

/** UC-C30: the numbers an admin sees for the missions in a date range. Zeros and nulls when there are none. */
export function summarizeMissions(rows: readonly MissionStatRow[]): MissionSummary {
  const byStatus: Record<MissionStatus, number> = { active: 0, paused: 0, ended_located: 0, ended_stopped: 0 };
  const categories = new Map<string | null, number>();
  for (const row of rows) {
    byStatus[row.status] += 1;
    categories.set(row.lpbCategory, (categories.get(row.lpbCategory) ?? 0) + 1);
  }
  const durations = rows.flatMap((row) =>
    row.endedAt ? [Math.max(0, row.endedAt.getTime() - row.createdAt.getTime()) / 60_000] : [],
  );
  return {
    total: rows.length,
    byStatus,
    averageDurationMinutes: average(durations),
    averageSearchers: average(rows.map((row) => row.searcherCount)),
    averageCoverage: average(rows.flatMap((row) => (row.coverage === null ? [] : [row.coverage]))),
    sosAlerts: rows.reduce((sum, row) => sum + row.sosCount, 0),
    categories: [...categories]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count || String(a.category).localeCompare(String(b.category))),
  };
}
