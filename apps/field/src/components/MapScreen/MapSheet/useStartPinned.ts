import { useStartBlockers } from '../../AssignedTask/StartSearchControls/useStartBlockers';
import { awaitsStart } from '../../AssignedTask/taskState';

/**
 * Whether "התחל חיפוש" sits outside the scrolling body. Only when it can be pressed (or the body is hidden): what is
 * still missing is long, and pinned it would leave no room for the task above it on a small phone.
 */
export function useStartPinned(taskStatus: string | null | undefined, missionPaused: boolean, collapsed: boolean) {
  const { blockers } = useStartBlockers();
  if (taskStatus === undefined || !awaitsStart(taskStatus, missionPaused)) return false;
  return collapsed || !!blockers?.ready;
}
