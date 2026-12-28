import type { ReactNode } from 'react';
import type { Participant } from '@trace/schemas';
import { Button } from '../../components/Button';
import { CallButton } from '../../components/CallButton';
import { CallsignChip } from '../../components/CallsignChip';
import { isSearching, lastReportAt, statusLabel } from '../participantStatus';
import { CoveredArea } from './CoveredArea';
import { LastGpsFact } from './LastGpsFact';
import { Position } from './Position';
import { ShowOnMapButton } from './ShowOnMapButton';
import { SearcherFieldProfile } from '../SearcherFieldProfile';
import { timeLabel, timeLabelWithDate } from '../timeLabel';
import styles from './SearcherPanel.module.css';

interface SearcherPanelProps {
  searcher: Participant;
  /** The polygon the searcher is assigned to, or null. */
  polygonName: string | null;
  /** The area of the hex cells the searcher covered, in square meters; null while it loads (decision 103). */
  coveredSquareMeters: number | null;
  coverageFailed: boolean;
  /** The mission ended: the position and battery are the last known. */
  historical?: boolean;
  onRetryCoverage: () => void;
  /** Centers the map on the searcher; without it, or without a position, there is no button. */
  onShowOnMap?: () => void;
  /** A section under the actions: taking the searcher off their polygon or out of the mission. */
  removal?: ReactNode;
  onClose: () => void;
}

/** Outside a search, or in an ended mission, the position and battery are the last known, not current. */
const panelLabels = (last: boolean) =>
  last ? { position: 'מיקום אחרון ידוע', battery: 'סוללה (אחרונה)' } : { position: 'מיקום נוכחי', battery: 'סוללה' };

const NONE = 'אין עדיין';

function connectivityOf(searcher: Participant, searching: boolean) {
  if (!searching) return { text: 'לא בחיפוש', className: undefined };
  return searcher.offline ? { text: 'לא מקוון', className: styles.warn } : { text: 'מקוון', className: styles.ok };
}

/**
 * One searcher's details over the map (UC-C10, wireframe Cd09): position, polygon, status, covered area, last update,
 * connectivity and battery (decision 13), then what the searcher told about themselves (UC-F18).
 */
export function SearcherPanel({
  searcher,
  polygonName,
  coveredSquareMeters,
  coverageFailed,
  historical,
  onRetryCoverage,
  onShowOnMap,
  removal,
  onClose,
}: SearcherPanelProps) {
  const updatedAt = lastReportAt(searcher);
  const searching = isSearching(searcher);
  // A searcher who never reported has nothing to call "last".
  const last = historical || (!searching && !!(updatedAt || searcher.gpsUnavailableSince));
  const labels = panelLabels(last);
  // Old data may be from another day, so it carries its date.
  const updatedLabel = last ? timeLabelWithDate : timeLabel;
  const connectivity = connectivityOf(searcher, searching);

  return (
    <section className={styles.panel} aria-label="פרטי מחפש">
      <div className={styles.head}>
        <CallsignChip callsign={searcher.callsign} state={searching && searcher.offline ? 'offline' : 'normal'} />
        <div className={styles.titles}>
          <h2 className={styles.name}>{searcher.name}</h2>
          <div className={styles.sub}>{statusLabel(searcher)}</div>
        </div>
        <Button variant="icon" aria-label="סגור" onPress={onClose}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </Button>
      </div>
      {searching && searcher.gpsUnavailableSince && (
        <p className={styles.warning} role="status">
          GPS לא זמין מאז <time dateTime={searcher.gpsUnavailableSince}>{timeLabel(searcher.gpsUnavailableSince)}</time>
        </p>
      )}
      <dl className={styles.facts}>
        <div className={styles.wide}>
          <dt>{labels.position}</dt>
          <dd>
            <Position position={searcher.position} takenAt={last ? searcher.positionAt : null} />
          </dd>
        </div>
        <div>
          <dt>פוליגון</dt>
          <dd>{polygonName ?? '—'}</dd>
        </div>
        <div>
          <dt>סטטוס</dt>
          <dd>{statusLabel(searcher)}</dd>
        </div>
        <div>
          <dt>שטח שכוסה</dt>
          <dd>
            <CoveredArea squareMeters={coveredSquareMeters} failed={coverageFailed} onRetry={onRetryCoverage} />
          </dd>
        </div>
        <div>
          <dt>עדכון אחרון</dt>
          <dd>{updatedAt ? <time dateTime={updatedAt}>{updatedLabel(updatedAt)}</time> : NONE}</dd>
        </div>
        <div>
          <dt>קישוריות</dt>
          <dd className={connectivity.className}>{connectivity.text}</dd>
        </div>
        <div>
          <dt>{labels.battery}</dt>
          <dd>{searcher.battery ? `${searcher.battery.level}%` : 'לא דווחה'}</dd>
        </div>
        {last && <LastGpsFact searcher={searcher} />}
      </dl>
      <SearcherFieldProfile profile={searcher.fieldProfile} />
      <div className={styles.actions}>
        <CallButton phone={searcher.phone} name={searcher.name} />
        <ShowOnMapButton searcher={searcher} onShow={onShowOnMap} />
      </div>
      {removal}
    </section>
  );
}
