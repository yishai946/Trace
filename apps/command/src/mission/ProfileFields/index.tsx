import {
  MAX_DESTINATION_LENGTH,
  MOBILITY_LABELS,
  MOBILITY_LEVELS,
  TERRAIN_TYPES,
  TERRAIN_TYPE_LABELS,
  TRAVEL_DIRECTIONS,
  TRAVEL_DIRECTION_LABELS,
} from '@trace/domain';
import type { MapProvider } from '@trace/map';
import { CATEGORY_OPTIONS } from '../categoryOptions';
import { ComboField } from '../../components/SelectField/ComboField';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { DestinationPoint } from './DestinationPoint';
import { hasCategory, type ProfileFormFields } from '../missingPersonForm';
import styles from './ProfileFields.module.css';

export const NO_CATEGORY_NOTICE = 'בלי קטגוריה אין המלצה: מפת ההסתברות לא תחושב עד שתיבחר קטגוריה.';

const optionsOf = <T extends string>(ids: readonly T[], labels: Record<T, string>) =>
  ids.map((id) => ({ id, label: labels[id] }));
const TERRAIN_OPTIONS = optionsOf(TERRAIN_TYPES, TERRAIN_TYPE_LABELS);
const MOBILITY_OPTIONS = optionsOf(MOBILITY_LEVELS, MOBILITY_LABELS);
const DIRECTION_OPTIONS = optionsOf(TRAVEL_DIRECTIONS, TRAVEL_DIRECTION_LABELS);

interface ProfileFieldsProps {
  values: ProfileFormFields;
  onChange: (changes: Partial<ProfileFormFields>) => void;
  /** A mission that ended shows its profile but does not change it (decision 53). */
  readOnly?: boolean;
  /** Why the ground type is set from the last known point while none is chosen; null or missing before it is known. */
  inferredGround?: string | null;
  /** With a map provider the commander can place the known destination, so it acts as a direction (#945). */
  provider?: MapProvider;
}

/**
 * The behavioural profile of the missing person (UC-C21): the category from the book, with search, the kind of
 * ground and mobility. The known direction and destination come from the questionnaire (UC-C22) and show here only
 * once set, so a saved value can still be corrected or cleared by hand. All optional; without a category the
 * system makes no recommendation and says so.
 */
export function ProfileFields({
  values,
  onChange,
  readOnly = false,
  inferredGround = null,
  provider,
}: ProfileFieldsProps) {
  return (
    <div className={styles.fields}>
      <ComboField
        className={styles.wide}
        label="קטגוריית נעדר"
        value={values.lpbCategory}
        onChange={(lpbCategory) => onChange({ lpbCategory })}
        options={CATEGORY_OPTIONS}
        noneLabel="לא ידוע"
        isReadOnly={readOnly}
      />
      {!hasCategory(values) && (
        <p className={`${styles.notice} ${styles.wide}`} role="note">
          {NO_CATEGORY_NOTICE}
        </p>
      )}
      <SelectField
        label="סוג שטח"
        value={values.terrainType}
        onChange={(terrainType) => onChange({ terrainType })}
        options={TERRAIN_OPTIONS}
        noneLabel={inferredGround ? 'אוטומטי לפי ה־LKP' : 'לא צוין'}
        description={inferredGround ? `לפי ה־LKP: ${inferredGround}` : undefined}
        isReadOnly={readOnly}
      />
      <SelectField
        label="ניידות"
        value={values.mobility}
        onChange={(mobility) => onChange({ mobility })}
        options={MOBILITY_OPTIONS}
        noneLabel="לא צוין"
        isReadOnly={readOnly}
      />
      {values.travelDirection && (
        <SelectField
          label="כיוון הליכה ידוע"
          value={values.travelDirection}
          onChange={(travelDirection) => onChange({ travelDirection })}
          options={DIRECTION_OPTIONS}
          noneLabel="לא ידוע"
          description="משפיע על מפת ההסתברות בקטגוריות שיש להן בספר טבלת זווית פיזור. גובר על מיקום היעד."
          isReadOnly={readOnly}
        />
      )}
      {values.destination && (
        <TextField
          className={styles.wide}
          label="יעד ידוע"
          maxLength={MAX_DESTINATION_LENGTH}
          isReadOnly={readOnly}
          value={values.destination}
          onChange={(destination) => onChange({ destination })}
        />
      )}
      {provider && (values.destination || values.destinationPosition) && (
        <DestinationPoint
          provider={provider}
          point={values.destinationPosition}
          onChange={(destinationPosition) => onChange({ destinationPosition })}
          readOnly={readOnly}
        />
      )}
    </div>
  );
}
