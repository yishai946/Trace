import type { Participant } from '@trace/schemas';
import { Button } from '../../components/Button';
import { CallButton } from '../../components/CallButton';
import { CallsignChip } from '../../components/CallsignChip';
import { formatCoordinate } from '../../pages/NewMissionPage/newMissionForm';
import { isSearching, statusLabel } from '../participantStatus';
import { SearcherFieldProfile } from '../SearcherFieldProfile';
import { timeLabel } from '../timeLabel';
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
  onClose: () => void;
}

/** In an ended mission the position and battery are the last known, not current. */
const panelLabels = (historical?: boolean) =>
  historical
    ? { position: 'מיקום אחרון ידוע', battery: 'סוללה (אחרונה)' }
    : { position: 'מיקום נוכחי', battery: 'סוללה' };

const NONE = 'אין עדיין';

/** `3.8 דונם` from a dunam (1,000 m²) up, else whole square meters. */
const areaLabel = (squareMeters: number) =>
  squareMeters >= 1000 ? `${(squareMeters / 1000).toFixed(1)} דונם` : `${Math.round(squareMeters)} מ״ר`;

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
  onClose,
}: SearcherPanelProps) {
  const labels = panelLabels(historical);
  const [lng, lat] = searcher.position ?? [];
  const updatedAt = searcher.lastUpdateAt ?? searcher.positionAt;
  const searching = isSearching(searcher);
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
          <dd dir="ltr" className={styles.start}>
            {lat === undefined || lng === undefined ? NONE : `${formatCoordinate(lat)}, ${formatCoordinate(lng)}`}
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
            {coverageFailed ? (
              <>
                <span className={styles.warn}>לא נטען</span>{' '}
                <Button variant="secondary" onPress={onRetryCoverage}>
                  נסה שוב
                </Button>
              </>
            ) : coveredSquareMeters === null ? (
              'טוען…'
            ) : coveredSquareMeters === 0 ? (
              NONE
            ) : (
              areaLabel(coveredSquareMeters)
            )}
          </dd>
        </div>
        <div>
          <dt>עדכון אחרון</dt>
          <dd>{updatedAt ? <time dateTime={updatedAt}>{timeLabel(updatedAt)}</time> : NONE}</dd>
        </div>
        <div>
          <dt>קישוריות</dt>
          <dd className={connectivity.className}>{connectivity.text}</dd>
        </div>
        <div>
          <dt>{labels.battery}</dt>
          <dd>{searcher.battery ? `${searcher.battery.level}%` : 'לא דווחה'}</dd>
        </div>
      </dl>
      <SearcherFieldProfile profile={searcher.fieldProfile} />
      <div className={styles.actions}>
        <CallButton phone={searcher.phone} name={searcher.name} />
      </div>
    </section>
  );
}
