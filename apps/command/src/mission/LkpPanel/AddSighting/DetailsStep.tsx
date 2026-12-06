import { formatLatLng, type LngLat } from '@trace/geo';
import type { SightingSource } from '@trace/schemas';
import { Button } from '../../../components/Button';
import { Checkbox } from '../../../components/Checkbox';
import { TextField } from '../../../components/TextField';
import type { SightingFormErrors } from '../sightingForm';
import styles from './AddSighting.module.css';
import { SourceField } from './SourceField';
import { WhenField } from './WhenField';
import type { WhenId } from './whenOptions';

interface DetailsStepProps {
  position: LngLat;
  asLkp: boolean;
  onAsLkp: (value: boolean) => void;
  source: SightingSource | null;
  when: WhenId;
  resolved: string;
  exact: string;
  description: string;
  errors: SightingFormErrors;
  onChangeSpot: () => void;
  onSource: (source: SightingSource | null) => void;
  onWhen: (when: WhenId) => void;
  onExact: (value: string) => void;
  onDescription: (value: string) => void;
}

/** Step 2: where it was (changeable), who saw it, when, and an optional short description. */
export function DetailsStep({
  position,
  asLkp,
  onAsLkp,
  source,
  when,
  resolved,
  exact,
  description,
  errors,
  onChangeSpot,
  onSource,
  onWhen,
  onExact,
  onDescription,
}: DetailsStepProps) {
  return (
    <>
      <div className={styles.spot}>
        <span className={styles.label}>מיקום התצפית</span>
        <span className={styles.coordinates} dir="ltr">
          {formatLatLng(position)}
        </span>
        <Button size="sm" onPress={onChangeSpot}>
          שנה מיקום
        </Button>
      </div>
      <SourceField value={source} onChange={onSource} error={errors.source} />
      <WhenField
        when={when}
        resolved={resolved}
        exact={exact}
        onChange={onWhen}
        onExactChange={onExact}
        error={errors.observedAt}
      />
      <TextField label="תיאור קצר (לא חובה)" value={description} onChange={onDescription} rows={3} maxLength={2000} />
      <Checkbox isSelected={asLkp} onChange={onAsLkp}>
        הצע כנקודה אחרונה
      </Checkbox>
      {asLkp && <p className={styles.hint}>התצפית תהפוך לנקודה האחרונה שנראה, אם היא מאוחרת מהנוכחית.</p>}
    </>
  );
}
