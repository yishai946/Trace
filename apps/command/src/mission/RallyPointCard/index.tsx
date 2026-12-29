import type { ThemeId } from '@trace/design';
import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { Button } from '../../components/Button';
import { PointRow } from '../../components/PointRow';
import { PlacePicker, type PlaceMode } from '../../map/PlacePicker';
import { formatCoordinate } from '../../pages/NewMissionPage/newMissionForm';
import { RallyMapDialog } from './RallyMapDialog';
import styles from './RallyPointCard.module.css';

interface RallyPointCardProps {
  provider: MapProvider;
  themeId: ThemeId;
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
}

const BLOCKED_NOTICES = {
  ended: 'אי אפשר לשנות נקודת כינוס במסע שהסתיים.',
  offline: 'אין חיבור לשרת. אפשר לשנות כשהחיבור יחזור.',
};

/** The mission's rally point in the mission details, and the ways to change it: a click on a map in a dialog, place search or coordinates (UC-C05, decision 91). */
export function RallyPointCard({
  provider,
  themeId,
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
  busy,
  error,
  saved,
  blocked,
}: RallyPointCardProps) {
  const savedStatus = saved && (
    <p className={styles.saved} role="status">
      נקודת הכינוס עודכנה.
    </p>
  );
  // To read, the point is a short row without the card around it, so the map beside it has the room.
  if (blocked || !editing) {
    return (
      <section className={styles.reading} aria-label="נקודת כינוס">
        <PointRow
          label="נקודת כינוס"
          detail={
            <span className={styles.badge}>
              <span className={styles.dot} aria-hidden="true" />
              פעילה
            </span>
          }
          point={point}
          action={
            !blocked && (
              <Button size="sm" onPress={onEdit}>
                עריכה
              </Button>
            )
          }
        />
        {blocked && <p className={styles.notice}>{BLOCKED_NOTICES[blocked]}</p>}
        {busy && <p className={styles.hint}>מעדכן…</p>}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {savedStatus}
      </section>
    );
  }
  return (
    <section
      className={styles.card}
      aria-label="נקודת כינוס"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        // Esc steps back one level: drop the chosen point, then leave editing.
        if (pending) onCancelChange?.();
        else onDoneEditing();
      }}
    >
      <div className={styles.head}>
        <h2 className={styles.title}>נקודת כינוס</h2>
        <span className={styles.badge}>
          <span className={styles.dot} aria-hidden="true" />
          פעילה
        </span>
      </div>
      <div className={styles.body}>
        <p className={styles.coords} dir="ltr">
          {formatCoordinate(point[1])}, {formatCoordinate(point[0])}
        </p>
        <h3 className={styles.label}>שינוי כינוס</h3>
        <PlacePicker
          provider={provider}
          pointName="נקודת הכינוס"
          point={point}
          mode={mode}
          onModeChange={onModeChange}
          onChange={(next) => {
            if (!busy) onChange(next);
          }}
          mapless
        />
        <p className={styles.hint}>מתעדכן מיד ב-Field. מחפש לא מקוון יקבל בחיבור הבא.</p>
        <RallyMapDialog provider={provider} themeId={themeId} point={point} isDisabled={busy} onPick={onChange} />
        <Button size="sm" isDisabled={busy} onPress={onDoneEditing}>
          סיום עריכה
        </Button>
        {pending && (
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
        {savedStatus}
      </div>
    </section>
  );
}
