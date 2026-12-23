import { isCriticalReport, type MissionStatus } from '@trace/domain';
import type { Report, Sos } from '@trace/schemas';
import { CriticalReportAlert } from '../CriticalReportAlert';
import { SafetyAlert } from '../SafetyAlert';
import type { SafetyWarning } from '../safetyWarnings';
import { SecondaryAlerts, type ArrivalFeed } from '../SecondaryAlerts';
import { SosAlert } from '../SosAlert';
import styles from './FloatingAlerts.module.css';

export interface FloatingAlertsProps {
  /** Newest first, as the API returns them. */
  reports: Report[];
  sos: Sos[];
  /** The SOS could not be loaded: whether one is active is not known. */
  sosFailed?: boolean;
  onRetrySos?: () => void;
  onOpenReport: (reportId: string) => void;
  /** Opens the mission control to end the mission as located (UC-C16); missing when it cannot be ended. */
  onFinish?: () => void;
  /** The safety and Coverage warnings that hold now (UC-S04), most urgent first. */
  warnings?: SafetyWarning[];
  onOpenSearcher?: (participantId: string) => void;
  onOpenSos: () => void;
  /** New reports and sightings (UC-C11, UC-C04). */
  arrivals?: ArrivalFeed;
  /** The mission's status: a paused search has its own banner (UC-C15). */
  status?: MissionStatus;
  /** Opens the mission control, where a paused search is resumed; missing when it cannot be. */
  onResume?: () => void;
  /** The closed warnings have their button in the app bar. */
  activeInBar?: boolean;
}

/**
 * The alerts that float at the top centre of the live map, by severity: the SOS on top (UC-C14), the critical report
 * under it (UC-C11), the safety warnings (UC-S04), then what is new and the pause banner.
 */
export function FloatingAlerts({
  reports,
  sos,
  sosFailed,
  onRetrySos,
  warnings = [],
  onOpenSearcher,
  onOpenReport,
  onFinish,
  onOpenSos,
  arrivals,
  status,
  onResume,
  activeInBar,
}: FloatingAlertsProps) {
  const quiet = !sosFailed && !sos.some((s) => s.status === 'active') && !reports.some(isCriticalReport);
  if (quiet && warnings.length === 0 && !arrivals?.banner.length && status !== 'paused') return null;
  return (
    <div className={styles.stack}>
      <SosAlert sos={sos} failed={sosFailed} onRetry={onRetrySos} onOpen={onOpenSos} />
      <CriticalReportAlert reports={reports} onOpen={onOpenReport} onFinish={onFinish} />
      <SafetyAlert warnings={warnings} onOpen={(id) => onOpenSearcher?.(id)} activeInBar={activeInBar} />
      <SecondaryAlerts arrivals={arrivals} status={status} onResume={onResume} />
    </div>
  );
}
