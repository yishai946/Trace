import { formatLatLng, type LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import type { EndMissionLocatedBody } from '@trace/schemas';
import { useState } from 'react';
import { DateTimeField } from '../../components/DateTimeField';
import { TextField } from '../../components/TextField';
import type { Place } from '../../map/geocoding';
import { PlacePicker, type PlaceMode } from '../../map/PlacePicker';
import { ConfirmEnd } from './ConfirmEnd';
import { DialogEndButtons } from './DialogEndButtons';
import { initialForm, toBody, validate, type EndLocatedErrors } from '../endLocatedForm';
import styles from './MissionControlPanel.module.css';

interface EndLocatedFormProps {
  provider: MapProvider;
  point: LngLat | null;
  mode: PlaceMode;
  onModeChange: (mode: PlaceMode) => void;
  onPoint: (point: LngLat) => void;
  onPlaceFound: (place: Place) => void;
  busy: boolean;
  error: string | null;
  offline: boolean;
  inField?: string[];
  onEnd: (body: EndMissionLocatedBody) => void;
  onEdit: () => void;
  /** No map beside the form: the place is found by search or typed, never clicked. */
  mapless?: boolean;
  /** The form is inside the ending dialog (mission details): it confirms itself, and this goes back. */
  onBack?: () => void;
}

/** "הנעדר אותר": where, when and an optional note; the end is confirmed in a popover first (UC-C16, decision 97). */
export function EndLocatedForm({
  provider,
  point,
  mode,
  onModeChange,
  onPoint,
  onPlaceFound,
  busy,
  error,
  offline,
  inField,
  onEnd,
  onEdit,
  mapless = false,
  onBack,
}: EndLocatedFormProps) {
  const [locatedAt, setLocatedAt] = useState(() => initialForm().locatedAt);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<EndLocatedErrors>({});
  const form = { position: point, locatedAt, note };
  const found = validate(form);
  const ready = Object.keys(found).length === 0;

  return (
    <form
      className={styles.form}
      aria-label="הנעדר אותר"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setErrors(found);
        if (ready && onBack) onEnd(toBody(form));
      }}
    >
      <h3 className={styles.label}>מיקום האיתור</h3>
      <PlacePicker
        provider={provider}
        pointName="נקודת האיתור"
        point={point}
        mode={mapless && mode === 'map' ? 'search' : mode}
        mapless={mapless}
        onModeChange={onModeChange}
        onChange={(next) => {
          onEdit();
          onPoint(next);
        }}
        onPlaceFound={onPlaceFound}
      />
      {point && mode !== 'coords' && (
        <p className={styles.coords} dir="ltr">
          {formatLatLng(point)}
        </p>
      )}
      {errors.position && !point && (
        <p className={styles.error} role="alert">
          {errors.position}
        </p>
      )}
      <DateTimeField
        label="זמן האיתור"
        value={locatedAt}
        onChange={(value) => {
          onEdit();
          setLocatedAt(value);
        }}
        isInvalid={!!errors.locatedAt && !locatedAt}
        errorMessage={errors.locatedAt}
      />
      <TextField
        label="הערה (אופציונלי)"
        rows={3}
        value={note}
        onChange={(value) => {
          onEdit();
          setNote(value);
        }}
      />
      <p className={styles.hint}>המסע מסתיים כ"הנעדר אותר" ונשמר לקריאה בלבד.</p>
      {offline && !onBack && <p className={styles.notice}>אין חיבור לשרת. אפשר לסיים את המסע כשהחיבור יחזור.</p>}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {onBack ? (
        <DialogEndButtons
          confirmLabel="כן, הנעדר אותר"
          busy={busy}
          offline={offline}
          inField={inField}
          onBack={onBack}
        />
      ) : (
        // One button whether the form is ready or not: a field that applies on blur must not swap it under the press.
        <ConfirmEnd
          label="הנעדר אותר…"
          question="לסיים את המסע: הנעדר אותר?"
          busy={busy}
          offline={offline}
          inField={inField}
          canOpen={() => {
            setErrors(found);
            return ready;
          }}
          onConfirm={() => onEnd(toBody(form))}
        />
      )}
    </form>
  );
}
