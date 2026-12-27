import {
  LPB_CATEGORIES,
  MOBILITY_LABELS,
  MOBILITY_LEVELS,
  TRAVEL_DIRECTIONS,
  TRAVEL_DIRECTION_LABELS,
  lpbCategory,
} from '@trace/domain';
import type { ProfileQuestionnaire } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { ComboField } from '../../components/SelectField/ComboField';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import type { ProfileFormFields } from '../missingPersonForm';
import styles from './ProfileQuestionnaire.module.css';

export const NOT_IN_MAP_NOTE = 'כיוון הליכה ויעד ידוע מוצגים למנהל ואינם נכנסים לחישוב מפת ההסתברות.';
export const REVIEW_NOTE = 'זו הצעה, לא עובדה. מידע ממשפחה עלול להיות שגוי. תקנו מה שצריך; רק מה שתאשרו ייכנס לטופס.';

const CATEGORY_OPTIONS = LPB_CATEGORIES.map(({ id, nameHe }) => ({ id, label: nameHe })).sort((a, b) =>
  a.label.localeCompare(b.label, 'he'),
);
const MOBILITY_OPTIONS = MOBILITY_LEVELS.map((id) => ({ id, label: MOBILITY_LABELS[id] }));
const DIRECTION_OPTIONS = TRAVEL_DIRECTIONS.map((id) => ({ id, label: TRAVEL_DIRECTION_LABELS[id] }));

interface ReviewProps {
  state: ProfileQuestionnaire;
  /** The commander approved: the profile fields to put in the form. */
  onApprove: (changes: Partial<ProfileFormFields>) => void;
  onCancel: () => void;
  /** The form as it is now: values the questionnaire did not set stay as they are. */
  current: ProfileFormFields;
}

const percent = (probability: number) => `${Math.round(probability * 100)}%`;

/** The profile the questionnaire came to, to correct before it goes into the form (UC-C22). */
export function Review({ state, onApprove, onCancel, current }: ReviewProps) {
  const shown = state.categories.filter(({ probability }) => probability >= 0.01);
  const [category, setCategory] = useState(state.categories[0]?.value ?? current.lpbCategory);
  const [mobility, setMobility] = useState<string>(state.facts.mobility ?? current.mobility);
  const [direction, setDirection] = useState<string>(state.facts.travelDirection ?? current.travelDirection);
  const [destination, setDestination] = useState(state.facts.destination ?? current.destination);
  return (
    <div className={styles.step}>
      <p className={styles.note}>{REVIEW_NOTE}</p>
      {!state.judged && (
        <p className={styles.note} role="status">
          אין מספיק מידע לקביעת קטגוריה. בחרו ידנית או הוסיפו פרטים.
        </p>
      )}
      {shown.length > 0 && (
        <div className={styles.answers}>
          {shown.map((option) => (
            <Button
              key={option.value}
              size="sm"
              variant={category === option.value ? 'primary' : undefined}
              aria-pressed={category === option.value}
              onPress={() => setCategory(option.value)}
            >
              {lpbCategory(option.value)?.nameHe ?? option.value}{' '}
              <span className={styles.percent}>{percent(option.probability)}</span>
            </Button>
          ))}
        </div>
      )}
      <ComboField
        label="קטגוריית נעדר"
        value={category}
        onChange={setCategory}
        options={CATEGORY_OPTIONS}
        noneLabel="לא ידוע"
      />
      <SelectField
        label="ניידות"
        value={mobility}
        onChange={setMobility}
        options={MOBILITY_OPTIONS}
        noneLabel="לא צוין"
      />
      <SelectField
        label="כיוון הליכה ידוע"
        value={direction}
        onChange={setDirection}
        options={DIRECTION_OPTIONS}
        noneLabel="לא ידוע"
      />
      <TextField label="יעד ידוע" value={destination} onChange={setDestination} maxLength={200} />
      <p className={styles.note}>{NOT_IN_MAP_NOTE}</p>
      <div className={styles.foot}>
        <Button size="sm" onPress={onCancel}>
          בטל
        </Button>
        <Button
          size="sm"
          variant="primary"
          onPress={() =>
            onApprove({ lpbCategory: category, mobility, travelDirection: direction, destination: destination.trim() })
          }
        >
          אשר והוסף לטופס
        </Button>
      </div>
    </div>
  );
}
