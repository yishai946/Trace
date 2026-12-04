import type { MissionStatus } from '@trace/domain';
import type { Sos } from '@trace/schemas';
import type { ReactNode } from 'react';
import { SecondaryAlerts, type ArrivalFeed } from '../SecondaryAlerts';
import type { PhoneScreen } from '../phoneScreen';
import styles from './PhoneMissionScreen.module.css';
import { SosStrip } from './SosStrip';

interface OtherScreenProps {
  /** The Reports, Messages or SOS screen. */
  screen: Exclude<PhoneScreen, 'map'>;
  content: ReactNode;
  sos: Sos[] | undefined;
  sosFailed: boolean;
  onRetrySos: () => void;
  onOpenSos: () => void;
  status: MissionStatus;
  arrivals?: ArrivalFeed;
  onResume?: () => void;
}

/** The screens that replace the map: the SOS strip, what is new and the pause banner over the screen. */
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
      {content}
    </>
  );
}
