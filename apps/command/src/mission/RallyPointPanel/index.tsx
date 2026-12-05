import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { Button } from '../../components/Button';
import type { Place } from '../../map/geocoding';
import { PlacePicker, type PlaceMode } from '../../map/PlacePicker';
import { formatCoordinate } from '../../pages/NewMissionPage/newMissionForm';
import styles from './RallyPointPanel.module.css';

interface RallyPointPanelProps {
  provider: MapProvider;
  /** The mission's current rally point. */
  point: LngLat;
  /** The commander is changing the point; otherwise the panel only shows it. */
  editing: boolean;
  onEdit: () => void;
  onDoneEditing: () => void;
  mode: PlaceMode;
  onModeChange: (mode: PlaceMode) => void;
  /** The commander chose a new point. Ignored while a change is being saved. */
  onChange: (point: LngLat) => void;
  onPlaceFound: (place: Place) => void;
  /** The point the commander chose, waiting for their confirmation; null when none. */
  pending?: LngLat | null;
  /** The commander confirmed replacing the rally point with `pending`. */
  onConfirm?: () => void;
  /** The commander dropped the chosen point. */
  onCancelChange?: () => void;
  /** A change is being saved. */
  busy: boolean;
  /** Why the last change failed. */
  error: string | null;
  /** The last change was saved. */
  saved: boolean;
  /** Why no change is possible now: the mission ended, or the server cannot be reached. */
  blocked: 'ended' | 'offline' | null;
  onClose: () => void;
}

const BLOCKED_NOTICES = {
  ended: 'אי אפשר לשנות נקודת כינוס במסע שהסתיים.',
  offline: 'אין חיבור לשרת. אפשר לשנות כשהחיבור יחזור.',
};

/** The mission's rally point, and the ways to change it: map click, place search or coordinates (UC-C05, wireframe Cd06). */
export function RallyPointPanel({
  provider,
  point,
  editing,
  onEdit,
  onDoneEditing,
  mode,
  onModeChange,
  onChange,
  pending = null,
  onConfirm,
  onCancelChange,
  onPlaceFound,
  busy,
  error,
  saved,
  blocked,
  onClose,
}: RallyPointPanelProps) {
  return (
    <section
      className={styles.panel}
      aria-label="נקודת כינוס"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        // Esc steps back one level: drop the chosen point, then leave editing, then close the panel.
        if (pending && editing) onCancelChange?.();
        else if (editing) onDoneEditing();
        else onClose();
      }}
    >
      <div className={styles.head}>
        <h2 className={styles.title}>נקודת כינוס</h2>
        <span className={styles.badge}>
          <span className={styles.dot} aria-hidden="true" />
          פעילה
        </span>
        <Button variant="icon" aria-label="סגור" onPress={onClose}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </Button>
      </div>
      <div className={styles.body}>
        <p className={styles.coords} dir="ltr">
          {formatCoordinate(point[1])}, {formatCoordinate(point[0])}
        </p>
        {blocked ? (
          <p className={styles.notice}>{BLOCKED_NOTICES[blocked]}</p>
        ) : !editing ? (
          <Button size="sm" onPress={onEdit}>
            עריכה
          </Button>
        ) : (
          <>
            <h3 className={styles.label}>שינוי כינוס</h3>
            <PlacePicker
              provider={provider}
              pointName="נקודת כינוס"
              point={point}
              mode={mode}
              onModeChange={onModeChange}
              onChange={(next) => {
                if (!busy) onChange(next);
              }}
              onPlaceFound={onPlaceFound}
            />
            <p className={styles.hint}>מתעדכן מיד ב-Field. מחפש לא מקוון יקבל בחיבור הבא.</p>
            <Button size="sm" isDisabled={busy} onPress={onDoneEditing}>
              סיום עריכה
            </Button>
          </>
        )}
        {pending && editing && !blocked && (
          <div className={styles.confirm} role="alertdialog" aria-label="אישור החלפת נקודת כינוס">
            <p className={styles.confirmText}>להחליף את נקודת הכינוס? הנקודה החדשה תישלח לכל המחפשים.</p>
            <p className={styles.coords} dir="ltr">
              {formatCoordinate(pending[1])}, {formatCoordinate(pending[0])}
            </p>
            <div className={styles.confirmActions}>
              <Button variant="primary" size="sm" autoFocus isDisabled={busy} onPress={onConfirm}>
                החלף נקודת כינוס
              </Button>
              <Button size="sm" isDisabled={busy} onPress={onCancelChange}>
                בטל
              </Button>
            </div>
          </div>
        )}
        {busy && <p className={styles.hint}>מעדכן…</p>}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className={styles.saved} role="status">
            נקודת הכינוס עודכנה.
          </p>
        )}
      </div>
    </section>
  );
}
