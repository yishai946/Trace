/** Whether there is something to report: while searching, in a pause of their own, or in the commander's pause. */
export function canReportFinding(taskStatus: string | null, missionPaused: boolean): boolean {
  return taskStatus === 'searching' || taskStatus === 'paused' || (missionPaused && taskStatus !== 'finished');
}
