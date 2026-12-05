import { formatLatLng } from '@trace/geo';
import type { Sos } from '@trace/schemas';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import { Checkbox } from '../../components/Checkbox';
import { useSeenIds } from '../seenIds';
import { timeLabel } from '../timeLabel';
import styles from './SosDialog.module.css';
import { useSosAlarm } from './useSosAlarm';

export interface SosDialogProps {
  /** Undefined while no mission is open. */
  missionId: string | undefined;
  /** Newest first, as the API returns them. Undefined while they load or when they could not be loaded. */
  sos: Sos[] | undefined;
  /** Opens the SOS screen on it. */
  onOpen: () => void;
  /** Names the mission when the SOS is not of the one on screen. */
  missionName?: string;
}

/**
 * The window that blocks the screen when an SOS comes in (UC-C14, decision 24): it says who and where, sounds the
 * beeps and stays until the commander acknowledges it, so an SOS is not missed on any screen. Acknowledging does not
 * close the SOS; the alert stays until it is closed. An SOS acknowledged is kept on the server for the commander, so it is not asked about again on a reload or in another browser.
 */
export function SosDialog({ missionId, sos, onOpen, missionName }: SosDialogProps) {
  const acknowledged = useSeenIds('sos_ack', missionId);
  // Until the server says which were acknowledged, none is shown, so an answered SOS does not sound again; a failed read shows them all.
  const waiting = acknowledged.ready
    ? (sos ?? []).filter((s) => s.status === 'active' && !acknowledged.ids.has(s.id))
    : [];
  const latest = waiting[0];
  const alarm = useSosAlarm(latest?.id);
  if (!latest) return null;
  const { callsign, name } = latest.sender;
  const acknowledge = () => {
    acknowledged.add([latest.id]);
  };

  return (
    <ModalOverlay className={styles.overlay} isOpen isDismissable={false} isKeyboardDismissDisabled>
      <Modal className={styles.modal}>
        <Dialog role="alertdialog" className={styles.dialog} aria-label="SOS חדש">
          <Heading slot="title" className={styles.title}>
            <span className={styles.tag}>{waiting.length > 1 ? `SOS · ${waiting.length}` : 'SOS'}</span>
            קריאת SOS חדשה
          </Heading>
          <div className={styles.who}>
            <CallsignChip callsign={callsign} state="sos" />
            <b className={styles.name}>{name}</b>
          </div>
          <p className={styles.facts}>
            {missionName ? `${missionName}, ` : ''}
            {latest.polygon ? `${latest.polygon.name}, ` : ''}
            <time className={styles.num} dateTime={latest.activatedAt}>
              {timeLabel(latest.activatedAt)}
            </time>
            {', '}
            {latest.location ? (
              <span className={styles.num}>{formatLatLng(latest.location.position.coordinates)}</span>
            ) : (
              'מיקום לא ידוע'
            )}
          </p>
          {latest.message && <blockquote className={styles.quote}>{latest.message}</blockquote>}
          <div className={styles.actions}>
            <Button
              variant="danger"
              autoFocus
              onPress={() => {
                acknowledge();
                onOpen();
              }}
            >
              פתח SOS
            </Button>
            <Button onPress={acknowledge}>ראיתי</Button>
            <Checkbox className={styles.sound} isSelected={alarm.soundOn} onChange={alarm.setSoundOn}>
              צליל התראה
            </Checkbox>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
