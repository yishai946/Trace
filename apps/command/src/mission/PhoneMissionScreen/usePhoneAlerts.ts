import type { Mission, Report, Sos } from '@trace/schemas';
import { useOpenWarnings } from '../SafetyAlert/useOpenWarnings';
import type { SafetyWarning } from '../safetyWarnings';
import type { ArrivalFeed } from '../SecondaryAlerts';
import { phoneAlerts } from './phoneAlerts';
import type { PhoneNotifications } from './phoneNotifications';

interface PhoneAlertsInput {
  mission: Mission;
  reports: Report[] | undefined;
  sos: Sos[] | undefined;
  sosFailed: boolean;
  warnings: SafetyWarning[];
  arrivals?: ArrivalFeed;
  notifications?: PhoneNotifications;
}

/** What the phone's map stage warns about, counting only the safety warnings that are still open (the commander has not dismissed). */
export function usePhoneAlerts({ arrivals, notifications, warnings, ...input }: PhoneAlertsInput) {
  return phoneAlerts({
    ...input,
    warnings: useOpenWarnings(warnings),
    arrivals: !!arrivals?.banner.length,
    popups: notifications?.popups,
  });
}
