import type { MissionStatus } from '@trace/domain';
import { ArrivalAlert } from '../ArrivalAlert';
import type { Arrival } from '../arrivals';
import { PausedAlert } from '../PausedAlert';

/** What the arrival banner needs: the arrivals to show and what the commander can do with them. */
export interface ArrivalFeed {
  banner: Arrival[];
  /** The reports and the sightings the commander has not seen: the numbers on the navigation. */
  unseenReports: number;
  unseenSightings: number;
  onOpen: (arrival: Arrival) => void;
  onDismiss: () => void;
}

export interface SecondaryAlertsProps {
  arrivals?: ArrivalFeed;
  status?: MissionStatus;
  /** Opens the mission control, where a paused search is resumed. */
  onResume?: () => void;
  compact?: boolean;
}

/** The alerts under the SOS, the critical report and the safety warnings: what is new, and that the search is paused. */
export function SecondaryAlerts({ arrivals, status, onResume, compact }: SecondaryAlertsProps) {
  return (
    <>
      {arrivals && (
        <ArrivalAlert
          arrivals={arrivals.banner}
          onOpen={arrivals.onOpen}
          onDismiss={arrivals.onDismiss}
          compact={compact}
        />
      )}
      {status && <PausedAlert status={status} onResume={onResume} compact={compact} />}
    </>
  );
}
