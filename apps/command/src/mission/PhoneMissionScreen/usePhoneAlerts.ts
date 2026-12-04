import { useOpenWarnings } from '../SafetyAlert/useOpenWarnings';
import { phoneAlerts } from './phoneAlerts';

/** What the phone's map stage warns about, counting only the safety warnings that are still open (the commander has not dismissed). */
export function usePhoneAlerts(input: Parameters<typeof phoneAlerts>[0]) {
  return phoneAlerts({ ...input, warnings: useOpenWarnings(input.warnings) });
}
