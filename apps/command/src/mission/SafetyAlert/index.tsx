import { useState } from 'react';
import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import type { SafetyWarning } from '../safetyWarnings';
import { timeLabel } from '../timeLabel';
import styles from './SafetyAlert.module.css';
import { ActiveWarnings } from '../ActiveWarnings';
import { WarningList } from '../ActiveWarnings/WarningList';
import { closeWarning, useClosedWarnings, useForgetEndedWarnings, useOpenWarnings } from './useOpenWarnings';

export interface SafetyAlertProps {
  /** Most urgent first. */
  warnings: SafetyWarning[];
  onOpen: (participantId: string) => void;
  /** The phone: one line under the top bar. */
  compact?: boolean;
  /** The closed warnings have their button in the app bar, not under the banner. */
  activeInBar?: boolean;
}

/**
 * The warning banner (UC-S04, wireframe Cd09 banner): one at a time, the most urgent first, with the count of all.
 * "הבא" moves to the next one; the X closes a warning, which then waits in the list of the active warnings until its
 * condition is over (a critical alert, SOS or critical report, has no X: it is handled, see its own banner). A
 * step below SOS and the critical report: marked by the word and the warning line, never by color alone.
 */
export function SafetyAlert({ warnings, onOpen, compact, activeInBar }: SafetyAlertProps) {
  const [index, setIndex] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const shown = useOpenWarnings(warnings);
  const closed = useClosedWarnings(warnings);
  useForgetEndedWarnings(warnings);
  const warning = shown[index % shown.length];
  // On the phone the closed warnings are counted on the banner's badge, which opens the whole list; with no banner (all
  // closed) their own button stays.
  const merged = !!compact && !!warning && closed.length > 0;
  return (
    <>
      {warning && (
        <section
          className={styles.alert}
          data-compact={compact || undefined}
          role="alert"
          aria-label={`אזהרה: ${warning.title}`}
        >
          {merged ? (
            <Button
              size="sm"
              aria-label={`אזהרות פעילות · ${warnings.length}`}
              aria-expanded={listOpen}
              onPress={() => setListOpen((open) => !open)}
            >
              {`אזהרות · ${warnings.length}`}
            </Button>
          ) : (
            <span className={styles.badge}>{shown.length > 1 ? `אזהרה · ${shown.length}` : 'אזהרה'}</span>
          )}
          <div className={styles.text}>
            {warning.callsign !== null && <CallsignChip callsign={warning.callsign} />} <b>{warning.name}</b>{' '}
            {warning.message}
            {warning.since && (
              <>
                , מאז{' '}
                <time className={styles.num} dateTime={warning.since}>
                  {timeLabel(warning.since)}
                </time>
              </>
            )}
          </div>
          {shown.length > 1 && <Button onPress={() => setIndex((i) => (i + 1) % shown.length)}>הבא</Button>}
          {warning.participantId && <Button onPress={() => onOpen(warning.participantId ?? '')}>פתח</Button>}
          <Button variant="icon" aria-label="סגור אזהרה" onPress={() => closeWarning(warning)}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </Button>
        </section>
      )}
      {merged && listOpen && <WarningList warnings={warnings} onOpen={onOpen} />}
      {!activeInBar && !merged && <ActiveWarnings warnings={closed} onOpen={onOpen} compact={compact} />}
    </>
  );
}
