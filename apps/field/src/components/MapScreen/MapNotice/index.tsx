import type { MissionPolygon } from '@trace/schemas';
import { apiBaseUrl } from '../../../api';
import { mapStatus } from '../../../mission/mapStatus';
import { mapWarnings, NOT_UP_TO_DATE, type MapWarning } from '../../../mission/mapWarning';
import { useSosOnMap } from '../../../sos/useSosOnMap';
import { useSession } from '../../../state/session';
import { GuidanceNotice } from './GuidanceNotice';
import { NoticeCard } from './NoticeCard';
import { SosNotice } from './SosNotice';
import { StatusNotice } from './StatusNotice';
import { useGuidedLines } from './useGuidedLines';
import { useOpenNotices } from './useOpenNotices';
import { WarningNotice } from './WarningNotice';

interface MapNoticeProps {
  /** The mission's polygons query, which the map cannot show without. */
  polygons: {
    isError: boolean;
    isFetching: boolean;
    data: MissionPolygon[] | undefined;
    refetch: () => unknown;
    notUpToDate: boolean;
  };
  /** A "הנעדר אותר" report is waiting to be sent. */
  locatedWaiting: boolean;
}

/** The warnings that hold now and the searcher did not close, with "saved information" as the last of them. */
function useNotices(locatedWaiting: boolean, notUpToDate: boolean) {
  const outsidePolygon = useSession((s) => s.outsidePolygon);
  const gpsLost = useSession((s) => s.gpsAvailable === false);
  // Only while tracking: after the activity ends the last reading says nothing.
  const batteryLevel = useSession((s) => (s.tracking ? s.batteryLevel : null));
  const active: (MapWarning | 'saved')[] = mapWarnings({ outsidePolygon, locatedWaiting, gpsLost, batteryLevel });
  return useOpenNotices(notUpToDate ? [...active, 'saved'] : active);
}

/**
 * The one card over the map (#1145): the searcher's own SOS (#1151), else what stops the map from showing, else the gravest warning, else the way along the
 * scan route, else that saved information shows. One at a time, so they never pile up over the map.
 */
export function MapNotice({ polygons, locatedWaiting }: MapNoticeProps) {
  const signedIn = useSession((s) => !!s.token);
  const missionId = useSession((s) => s.missionId);
  const polygonId = useSession((s) => s.participation?.polygonId);
  const lines = useGuidedLines();
  const { open, close } = useNotices(locatedWaiting, polygons.notUpToDate);
  const status = mapStatus({
    apiConfigured: !!apiBaseUrl,
    signedIn,
    missionId,
    isError: polygons.isError,
    isFetching: polygons.isFetching,
    hasData: !!polygons.data,
  });
  const { sos } = useSosOnMap();
  const [first] = open;
  if (sos) return <SosNotice sos={sos} />;
  if (status) return <StatusNotice status={status} onRetry={() => polygons.refetch()} />;
  if (first && first !== 'saved') {
    const polygon = polygons.data?.find((p) => p.id === polygonId);
    return <WarningNotice warning={first} polygon={polygon} onDismiss={() => close(first)} />;
  }
  if (lines) return <GuidanceNotice lines={lines} />;
  if (!first) return null;
  return <NoticeCard tone="warning" title={NOT_UP_TO_DATE} action={{ label: 'הבנתי', onPress: () => close(first) }} />;
}
