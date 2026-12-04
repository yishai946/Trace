import type { MissionStatus } from '@trace/domain';
import type { Sos } from '@trace/schemas';
import type { ReactNode } from 'react';
import { NotificationToast } from '../NotificationToast';
import { SecondaryAlerts, type ArrivalFeed } from '../SecondaryAlerts';
import type { PhoneScreen } from '../phoneScreen';
import type { PhoneNotifications } from './phoneNotifications';
import styles from './PhoneMissionScreen.module.css';
import { SosStrip } from './SosStrip';

interface OtherScreenProps {
  /** The Reports, Messages, SOS or notifications screen. */
  screen: Exclude<PhoneScreen, 'map'>;
  content: ReactNode;
  sos: Sos[] | undefined;
  sosFailed: boolean;
  onRetrySos: () => void;
  onOpenSos: () => void;
  status: MissionStatus;
  arrivals?: ArrivalFeed;
  onResume?: () => void;
  popups?: PhoneNotifications['popups'];
}

/** The screens that replace the map: the SOS strip, what is new, the pause banner and the popups over the screen. */
export function OtherScreen({
  screen,
  content,
  sos,
  sosFailed,
  onRetrySos,
  onOpenSos,
  status,
  arrivals,
  onResume,
  popups,
}: OtherScreenProps) {
  const banner = screen !== 'reports' && !!arrivals?.banner.length;
  return (
    <>
      <SosStrip screen={screen} sos={sos} failed={sosFailed} onRetry={onRetrySos} onOpen={onOpenSos} />
      {/* The Reports screen lists what is new, so it does not announce it (as on the desktop). */}
      {(banner || status === 'paused') && (
        <div className={`${styles.strip} ${styles.alerts}`}>
          <SecondaryAlerts compact arrivals={banner ? arrivals : undefined} status={status} onResume={onResume} />
        </div>
      )}
      {popups && popups.toasts.length > 0 && (
        <div className={styles.strip}>
          <NotificationToast compact {...popups} />
        </div>
      )}
      {content}
    </>
  );
}
