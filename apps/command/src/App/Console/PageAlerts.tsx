import type { MissionStatus } from '@trace/domain';
import { alertsUnknownSos } from '../../mission/missionQueries';
import { MAP_VIEWS, type MissionView } from '../../mission/MissionNav';
import { SafetyAlert } from '../../mission/SafetyAlert';
import type { SafetyWarning } from '../../mission/safetyWarnings';
import { SecondaryAlerts, type ArrivalFeed } from '../../mission/SecondaryAlerts';
import { SosAlert } from '../../mission/SosAlert';
import type { MissionData } from './useMissionData';

/**
 * The alerts over the searchers, Reports, Messages and Timeline pages: the SOS (UC-C14: it stays until the SOS is
 * closed), the safety warnings (UC-S04), what is new and the pause banner. The map floats its own, and the Timeline, where the SOS alert leads, pins the SOS itself.
 */
export function PageAlerts({
  view,
  sos,
  onOpenSos,
  arrivals,
  status,
  onResume,
  warnings,
  onOpenSearcher,
}: {
  view: MissionView;
  sos: MissionData['sos'];
  onOpenSos: () => void;
  arrivals: ArrivalFeed;
  status: MissionStatus;
  onResume?: () => void;
  /** The safety warnings that hold now, most urgent first. */
  warnings: SafetyWarning[];
  onOpenSearcher: (participantId: string) => void;
}) {
  if (MAP_VIEWS.includes(view)) return null;
  return (
    <>
      {view !== 'timeline' && (
        <SosAlert sos={sos.data} failed={alertsUnknownSos(sos)} onRetry={() => void sos.refetch()} onOpen={onOpenSos} />
      )}
      <SafetyAlert warnings={warnings} onOpen={onOpenSearcher} activeInBar />
      {/* The Reports page lists what is new, so it does not announce it. */}
      <SecondaryAlerts arrivals={view === 'reports' ? undefined : arrivals} status={status} onResume={onResume} />
    </>
  );
}
