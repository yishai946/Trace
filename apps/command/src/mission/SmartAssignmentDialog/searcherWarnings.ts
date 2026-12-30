import { LOW_BATTERY_PERCENT, STALE_POSITION_MS, type AssignmentPlan, type PlanWarning } from '@trace/domain';
import type { Participant } from '@trace/schemas';

/** What holds for a searcher whatever area is chosen for them, so it stays on the row when the line is edited. */
export function searcherWarnings(plan: AssignmentPlan, participant: Participant, now = new Date()): PlanWarning[] {
  const line = plan.lines.find((row) => row.searcherId === participant.id);
  if (line) return line.warnings.filter((warning) => warning !== 'alone_on_steep');
  const warnings: PlanWarning[] = [];
  const { position, positionAt, battery, taskStatus } = participant;
  if (!position) warnings.push('no_location');
  else if (!positionAt || now.getTime() - Date.parse(positionAt) > STALE_POSITION_MS) warnings.push('stale_location');
  if (battery && battery.level < LOW_BATTERY_PERCENT) warnings.push('low_battery');
  if (taskStatus === 'searching') warnings.push('searching');
  return warnings;
}
