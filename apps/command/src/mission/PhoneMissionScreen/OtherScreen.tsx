import type { Sos } from '@trace/schemas';
import type { ReactNode } from 'react';
import { NotificationToast } from '../NotificationToast';
import type { PhoneScreen } from '../phoneScreen';
import type { PhoneNotifications } from './phoneNotifications';
import styles from './PhoneMissionScreen.module.css';
import { SosStrip } from './SosStrip';

interface OtherScreenProps {
  /** Not the map. */
  screen: Exclude<PhoneScreen, 'map'>;
  /** Newest first. Undefined while they load or when they could not be loaded. */
  sos: Sos[] | undefined;
  sosFailed: boolean;
  onRetrySos: () => void;
  onOpenSos: () => void;
  popups: PhoneNotifications['popups'] | undefined;
  /** The screens that take the place of the map. */
  content: Record<Exclude<PhoneScreen, 'map'>, ReactNode>;
}

/** A screen in place of the map: the SOS alert and the popups of new notifications above it, in the flow, then the screen. */
export function OtherScreen({ screen, sos, sosFailed, onRetrySos, onOpenSos, popups, content }: OtherScreenProps) {
  return (
    <>
      <SosStrip screen={screen} sos={sos} failed={sosFailed} onRetry={onRetrySos} onOpen={onOpenSos} />
      {popups && popups.toasts.length > 0 && (
        <div className={styles.strip}>
          <NotificationToast compact {...popups} />
        </div>
      )}
      {content[screen]}
    </>
  );
}
