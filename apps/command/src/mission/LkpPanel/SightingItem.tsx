import type { LkpDecision, Sighting } from '@trace/schemas';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import { isRowClick } from '../../components/rowClick';
import { timeLabelWithDate } from '../timeLabel';
import { LastSeenCompare } from './AddSighting/LastSeenCompare';
import type { LkpSide } from './AddSighting/Side';
import { CoordinatesButton } from './CoordinatesButton';
import styles from './LkpPanel.module.css';
import { HeatmapClue } from './HeatmapClue';
import { sourceLabel } from './lkpText';

interface SightingItemProps {
  sighting: Sighting;
  selected: boolean;
  /** The mission accepts LKP changes: a candidate can be made the LKP or rejected from here. */
  writable: boolean;
  disabled: boolean;
  /** Where the last-seen point is now, to compare before moving it. */
  current: LkpSide | null;
  onDecide: (sightingId: string, decision: LkpDecision) => void;
  /** Includes the sighting in the heat map as a clue, or takes it out (UC-C29). */
  onIncludeInHeatmap: (sightingId: string, included: boolean) => void;
  /** Shows the sighting on the map. */
  onShowPoint: (id: string) => void;
}

/** One sighting on the timeline: its number on the rail, then when, who saw it and where it stands as an LKP. */
export function SightingItem({
  sighting,
  selected,
  writable,
  disabled,
  current,
  onDecide,
  onIncludeInHeatmap,
  onShowPoint,
}: SightingItemProps) {
  const { reportedBy } = sighting;
  const row = useRef<HTMLLIElement>(null);
  const [confirming, setConfirming] = useState(false);
  // A sighting chosen on the map or in a notification may be below the fold of a short panel.
  useEffect(() => {
    if (selected) row.current?.scrollIntoView?.({ block: 'nearest' });
  }, [selected]);
  const decidable = sighting.lkpCandidate && writable;
  const state = sighting.lkpCandidate ? 'candidate' : (sighting.lkpDecision ?? 'plain');
  return (
    <li ref={row} className={styles.sighting} aria-current={selected ? 'true' : undefined}>
      <span className={styles.diamond} data-state={state} aria-hidden="true">
        <svg viewBox="0 0 24 24" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 2l10 10-10 10L2 12z" />
        </svg>
        <span>{sighting.number}</span>
      </span>
      {/* A click on the card is the pointer shortcut for the coordinates button inside it. */}
      <div
        className={styles.sightingCard}
        data-state={state}
        onClick={(event) => isRowClick(event) && onShowPoint(sighting.id)}
      >
        <div className={styles.sightingHead}>
          <span className={`${styles.time} ${styles.num}`}>{timeLabelWithDate(sighting.observedAt)}</span>
          <span className={styles.badge} data-tone="neutral">
            {sourceLabel(sighting)}
          </span>
          {reportedBy.callsign !== null && (
            <>
              <CallsignChip callsign={reportedBy.callsign} />
              <span className={styles.meta}>{reportedBy.name}</span>
            </>
          )}
        </div>
        {(sighting.lkpCandidate || sighting.lkpDecision) && (
          <div className={styles.sightingHead}>
            {sighting.lkpCandidate && (
              <span className={styles.badge} data-tone="accent">
                מוצע כנראה לאחרונה
              </span>
            )}
            {sighting.lkpDecision === 'accepted' && (
              <span className={styles.badge} data-tone="accent">
                נראה לאחרונה
              </span>
            )}
            {sighting.lkpDecision === 'rejected' && <span className={styles.meta}>נדחה</span>}
          </div>
        )}
        <CoordinatesButton
          point={sighting.position}
          what={`תצפית ${sighting.number}`}
          onPress={() => onShowPoint(sighting.id)}
        />
        {sighting.description && <p className={styles.description}>{sighting.description}</p>}
        <HeatmapClue
          sighting={sighting}
          writable={writable}
          disabled={disabled}
          onIncludeInHeatmap={onIncludeInHeatmap}
        />
        {decidable && (
          <div className={styles.row}>
            <Button size="sm" variant="primary" isDisabled={disabled} onPress={() => setConfirming(true)}>
              הפוך לנראה לאחרונה
            </Button>
            <Button size="sm" isDisabled={disabled} onPress={() => onDecide(sighting.id, 'rejected')}>
              דחה
            </Button>
          </div>
        )}
      </div>
      {/* Gone once there is nothing to decide, e.g. a newer point arrived while it was open. */}
      {confirming && decidable && (
        <LastSeenCompare
          current={current}
          next={sighting}
          busy={disabled}
          error={null}
          onAccept={() => {
            setConfirming(false);
            onDecide(sighting.id, 'accepted');
          }}
          onBack={() => setConfirming(false)}
        />
      )}
    </li>
  );
}
