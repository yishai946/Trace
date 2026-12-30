import type { Participant } from '@trace/schemas';
import { isSearching, lastReportAt } from '../participantStatus';
import { timeLabel, timeLabelWithDate } from '../timeLabel';
import { CoveredArea } from './CoveredArea';
import { LastGpsFact } from './LastGpsFact';
import { Position } from './Position';
import styles from './SearcherPanel.module.css';

interface SearcherFactsProps {
  searcher: Participant;
  polygonName: string | null;
  coveredSquareMeters: number | null;
  coverageFailed: boolean;
  historical?: boolean;
  onRetryCoverage: () => void;
}

/** Outside a search, or in an ended mission, the position and battery are the last known, not current. */
const panelLabels = (last: boolean) =>
  last ? { position: 'מיקום אחרון ידוע', battery: 'סוללה (אחרונה)' } : { position: 'מיקום נוכחי', battery: 'סוללה' };

const NONE = 'אין עדיין';

function connectivityOf(searcher: Participant, searching: boolean) {
  if (!searching) return { text: 'לא בחיפוש', className: undefined };
  return searcher.offline ? { text: 'לא מקוון', className: styles.warn } : { text: 'מקוון', className: styles.ok };
}

/** Position, polygon, covered area, last update, connectivity and battery (decision 13). */
export function SearcherFacts({
  searcher,
  polygonName,
  coveredSquareMeters,
  coverageFailed,
  historical,
  onRetryCoverage,
}: SearcherFactsProps) {
  const updatedAt = lastReportAt(searcher);
  const searching = isSearching(searcher);
  // A searcher who never reported has nothing to call "last".
  const last = historical || (!searching && !!(updatedAt || searcher.gpsUnavailableSince));
  const labels = panelLabels(last);
  // Old data may be from another day, so it carries its date.
  const updatedLabel = last ? timeLabelWithDate : timeLabel;
  const connectivity = connectivityOf(searcher, searching);

  return (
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
  );
}
