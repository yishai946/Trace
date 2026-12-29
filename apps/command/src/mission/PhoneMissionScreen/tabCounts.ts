import type { ArrivalFeed } from '../SecondaryAlerts';

/** The numbers on the tab bar: what is new on the board and in the reports, and the active SOS (`?` when unknown). */
export const tabCounts = (arrivals: ArrivalFeed | undefined, sosFailed: boolean, activeSos: number) => ({
  board: arrivals?.unseenSightings,
  reports: arrivals?.unseenReports ?? 0,
  timeline: sosFailed ? null : activeSos,
});
