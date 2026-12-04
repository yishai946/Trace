import { SosAlert } from '../../mission/SosAlert';
import { MAP_VIEWS, type MissionView } from '../../mission/MissionNav';
import type { MissionData } from './useMissionData';

/**
 * The SOS alert over the searchers, Reports, Messages and Timeline pages (UC-C14: it stays until the SOS is closed).
 * The map views float their own, and the SOS page is where the alert leads.
 */
export function PageSosAlert({
  view,
  sos,
  onOpenSos,
}: {
  view: MissionView;
  sos: MissionData['sos'];
  onOpenSos: () => void;
}) {
  if (MAP_VIEWS.includes(view) || view === 'sos') return null;
  return <SosAlert sos={sos.data} failed={sos.isError} onRetry={() => void sos.refetch()} onOpen={onOpenSos} />;
}
