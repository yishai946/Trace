import type { Mission, Report, Sos } from '@trace/schemas';
import type { ReactNode, Ref } from 'react';
import { Button } from '../../components/Button';
import { CloseIcon } from '../../components/icons';
import { CriticalReportAlert } from '../CriticalReportAlert';
import { JoinCodePanel } from '../JoinCodePanel';
import { NotificationToast } from '../NotificationToast';
import type { PhoneNotifications } from './phoneNotifications';
import { SafetyAlert } from '../SafetyAlert';
import type { SafetyWarning } from '../safetyWarnings';
import { SecondaryAlerts, type ArrivalFeed } from '../SecondaryAlerts';
import { SosAlert } from '../SosAlert';
import styles from './PhoneMissionScreen.module.css';

interface OverlaysProps {
  /** Goes on the alerts' box, to measure how far they reach down the map. */
  alertsRef: Ref<HTMLDivElement>;
  mission: Mission;
  /** A critical report is waiting: its alert shows. */
  critical: boolean;
  /** The mission's SOS, newest first: an active one shows its alert above the others. Undefined while they load. */
  sos: Sos[] | undefined;
  /** The SOS could not be loaded: the alert says the state is unknown. */
  sosFailed: boolean;
  onRetrySos: () => void;
  /** Newest first. Undefined while they load. */
  reports: Report[] | undefined;
  /** Why the mission opened with a problem, e.g. the photo that was not saved. */
  notice: string | null;
  joinOpen: boolean;
  onCloseJoin: () => void;
  /** The open place search; null when it is closed. */
  search: ReactNode;
  onCloseSearch: () => void;
  onOpenReport: (id: string) => void;
  onOpenSos: () => void;
  /** The safety and Coverage warnings that hold now (UC-S04), most urgent first. */
  warnings: SafetyWarning[];
  onOpenSearcher: (participantId: string) => void;
  /** Opens the mission control to verify and end the mission (UC-C16); missing when it cannot be ended now. */
  onFinish?: () => void;
  /** New reports and sightings (UC-C11, UC-C04). */
  arrivals?: ArrivalFeed;
  /** Opens the mission control, where a paused search is resumed; missing when it cannot be. */
  onResume?: () => void;
  /** The popups of new notifications, under the alerts. */
  popups?: PhoneNotifications['popups'];
}

type AlertInputs = Pick<
  OverlaysProps,
  'mission' | 'critical' | 'sos' | 'sosFailed' | 'warnings' | 'arrivals' | 'popups'
>;

/** Whether any of the alerts shows now. */
function hasAlerts({ mission, critical, sos, sosFailed, warnings, arrivals, popups }: AlertInputs): boolean {
  const sosActive = (sos ?? []).some((s) => s.status === 'active');
  const open = [
    warnings.length > 0,
    arrivals?.banner.length,
    mission.status === 'paused',
    critical,
    sosActive,
    popups?.toasts.length,
  ];
  return sosFailed || open.some(Boolean);
}

/** What stacks under the top bar when there is something to say: the critical alert, the safety warning, a notice, the join code, the search. */
export function Overlays({
  alertsRef,
  mission,
  critical,
  sos,
  sosFailed,
  onRetrySos,
  reports,
  notice,
  joinOpen,
  onCloseJoin,
  search,
  onCloseSearch,
  onOpenReport,
  onOpenSos,
  warnings,
  onOpenSearcher,
  onFinish,
  arrivals,
  onResume,
  popups,
}: OverlaysProps) {
  const alerts = hasAlerts({ mission, critical, sos, sosFailed, warnings, arrivals, popups });
  if (!alerts && !notice && !joinOpen && !search) return null;
  return (
    <div className={styles.below}>
      {alerts && (
        <div ref={alertsRef} className={styles.alerts}>
          <SosAlert compact sos={sos} failed={sosFailed} onRetry={onRetrySos} onOpen={onOpenSos} />
          {critical && (
            <CriticalReportAlert compact reports={reports ?? []} onOpen={onOpenReport} onFinish={onFinish} />
          )}
          <SafetyAlert compact warnings={warnings} onOpen={onOpenSearcher} />
          <SecondaryAlerts compact arrivals={arrivals} status={mission.status} onResume={onResume} />
          {popups && <NotificationToast compact {...popups} />}
        </div>
      )}
      {notice && (
        <p className={styles.notice} role="alert">
          {notice}
        </p>
      )}
      {joinOpen && <JoinCodePanel mission={mission} onClose={onCloseJoin} />}
      {search && (
        <div className={styles.search}>
          {search}
          <Button variant="icon" aria-label="סגור חיפוש" onPress={onCloseSearch}>
            <CloseIcon />
          </Button>
        </div>
      )}
    </div>
  );
}
