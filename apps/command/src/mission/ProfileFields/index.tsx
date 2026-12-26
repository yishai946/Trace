import {
  EXPERIENCE_LABELS,
  EXPERIENCE_LEVELS,
  LPB_CATEGORIES,
  MAX_DESTINATION_LENGTH,
  MOBILITY_LABELS,
  MOBILITY_LEVELS,
  TERRAIN_TYPES,
  TERRAIN_TYPE_LABELS,
  TRAVEL_DIRECTIONS,
  TRAVEL_DIRECTION_LABELS,
} from '@trace/domain';
import { ComboField } from '../../components/SelectField/ComboField';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { hasCategory, type ProfileFormFields } from '../missingPersonForm';
import styles from './ProfileFields.module.css';

export const NO_CATEGORY_NOTICE = 'בלי קטגוריה אין המלצה: מפת ההסתברות לא תחושב עד שתיבחר קטגוריה.';

const CATEGORY_OPTIONS = LPB_CATEGORIES.map(({ id, nameHe }) => ({ id, label: nameHe })).sort((a, b) =>
  a.label.localeCompare(b.label, 'he'),
);
const optionsOf = <T extends string>(ids: readonly T[], labels: Record<T, string>) =>
  ids.map((id) => ({ id, label: labels[id] }));
const TERRAIN_OPTIONS = optionsOf(TERRAIN_TYPES, TERRAIN_TYPE_LABELS);
const EXPERIENCE_OPTIONS = optionsOf(EXPERIENCE_LEVELS, EXPERIENCE_LABELS);
const MOBILITY_OPTIONS = optionsOf(MOBILITY_LEVELS, MOBILITY_LABELS);
const DIRECTION_OPTIONS = optionsOf(TRAVEL_DIRECTIONS, TRAVEL_DIRECTION_LABELS);

interface ProfileFieldsProps {
  values: ProfileFormFields;
  onChange: (changes: Partial<ProfileFormFields>) => void;
  /** A mission that ended shows its profile but does not change it (decision 53). */
  readOnly?: boolean;
}

/**
 * The behavioural profile of the missing person (UC-C21): the category from the book, with search, the kind of
 * ground, experience and mobility, and a known destination or direction. All optional; without a category the
 * system makes no recommendation and says so.
 */
export function ProfileFields({ values, onChange, readOnly = false }: ProfileFieldsProps) {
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
        noneLabel="לא צוין"
        isReadOnly={readOnly}
      />
      <SelectField
        label="ניסיון"
        value={values.experience}
        onChange={(experience) => onChange({ experience })}
        options={EXPERIENCE_OPTIONS}
        noneLabel="לא צוין"
        description="מוצג למנהל, ואינו נכנס לחישוב."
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
      <SelectField
        label="כיוון הליכה ידוע"
        value={values.travelDirection}
        onChange={(travelDirection) => onChange({ travelDirection })}
        options={DIRECTION_OPTIONS}
        noneLabel="לא ידוע"
        isReadOnly={readOnly}
      />
      <TextField
        className={styles.wide}
        label="יעד ידוע"
        maxLength={MAX_DESTINATION_LENGTH}
        isReadOnly={readOnly}
        value={values.destination}
        onChange={(destination) => onChange({ destination })}
      />
    </div>
  );
}
