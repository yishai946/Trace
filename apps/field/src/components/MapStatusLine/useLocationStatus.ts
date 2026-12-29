import { useEffect, useState } from 'react';
import { useConnectivity } from '../../connectivity';
import { onOutboxChange, pendingReportCount } from '../../outbox';
import { useSession } from '../../state/session';
import { useNow } from '../../timeAgo/useNow';
import { useLocationSent } from '../../tracking/locationSent';
import { locationStatus, type LocationStatus } from '../../tracking/locationStatus';

/** How often "sent N seconds ago" is counted again. */
const TICK_MS = 1000;

function useWaitingReports(): number {
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    let active = true;
    const load = () =>
      void pendingReportCount().then(
        (count) => active && setWaiting(count),
        () => undefined,
      );
    load();
    const off = onOutboxChange(load);
    return () => {
      active = false;
      off();
    };
  }, []);
  return waiting;
}

export function useLocationStatus(): LocationStatus {
  const tracking = useSession((s) => s.tracking);
  const taskStatus = useSession((s) => s.participation?.taskStatus ?? null);
  const gpsLost = useSession((s) => s.gpsAvailable === false);
  const offline = useConnectivity((s) => s.online === false);
  const sentAt = useLocationSent((s) => s.at);
  const waiting = useWaitingReports();
  const now = useNow(TICK_MS, tracking);
  return locationStatus({ tracking, taskStatus, offline, gpsLost, waiting, sentAt, now });
}
