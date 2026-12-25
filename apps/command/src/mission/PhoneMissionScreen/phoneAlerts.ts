import { isCriticalReport, isMissionEnded } from '@trace/domain';
import type { Mission, Report, Sos } from '@trace/schemas';

/** What the phone's map stage warns about: whether a critical report waits and how many SOS are active. */
export function phoneAlerts(input: { mission: Mission; reports: Report[] | undefined; sos: Sos[] | undefined }) {
  // An ended mission is read-only: the alert would lead to a report that cannot be handled.
  const critical = !isMissionEnded(input.mission.status) && (input.reports ?? []).some(isCriticalReport);
  // An SOS raised before the end can still be active, so it shows in an ended mission too.
  const activeSos = (input.sos ?? []).filter((s) => s.status === 'active').length;
  return { critical, activeSos };
}
