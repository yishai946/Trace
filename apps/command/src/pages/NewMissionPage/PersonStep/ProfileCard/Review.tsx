import { MOBILITY_LABELS, MOBILITY_LEVELS, lpbCategory } from '@trace/domain';
import type { ProfileQuestionnaire } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../../../components/Button';
import { InfoIcon } from '../../../../components/icons';
import { SelectField } from '../../../../components/SelectField';
import { ComboField } from '../../../../components/SelectField/ComboField';
import { CATEGORY_OPTIONS } from '../../../../mission/categoryOptions';
import type { ProfileFormFields } from '../../../../mission/missingPersonForm';
import styles from './ProfileCard.module.css';

const MOBILITY_OPTIONS = MOBILITY_LEVELS.map((id) => ({ id, label: MOBILITY_LABELS[id] }));

interface ReviewProps {
  state: ProfileQuestionnaire;
  /** The profile of the form so far: what the questionnaire did not say stays as it is. */
  current: ProfileFormFields;
  onApprove: (changes: Partial<ProfileFormFields>) => void;
  onBack: () => void;
}

/** What the questionnaire came to, to correct before it goes into the form: the likely categories and the mobility. */
export function Review({ state, current, onApprove, onBack }: ReviewProps) {
  const shown = state.categories.filter(({ probability }) => probability >= 0.01);
  const [category, setCategory] = useState(shown[0]?.value ?? current.lpbCategory);
  const [mobility, setMobility] = useState<string>(state.facts.mobility ?? current.mobility);
  const approve = () =>
    onApprove({
      lpbCategory: category,
      mobility,
      travelDirection: state.facts.travelDirection ?? current.travelDirection,
      destination: state.facts.destination ?? current.destination,
    });
  return (
    <>
      <div className={styles.banner} role="note">
        <InfoIcon />
        <span>{state.judged ? 'הצעה בלבד. אפשר לתקן.' : 'אין מספיק מידע לקטגוריה. בחרו ידנית או השאירו ריק.'}</span>
      </div>
      {shown.length > 0 && (
        <div className={styles.choices} role="group" aria-label="קטגוריה מוצעת">
          {shown.map(({ value, probability }) => (
            <button
              key={value}
              type="button"
              className={styles.choice}
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
            >
              <span className={styles.choiceName}>{lpbCategory(value)?.nameHe ?? value}</span>
              <span className={styles.choiceMeter} aria-hidden="true">
                <span className={styles.meterFill} style={{ display: 'block', inlineSize: `${probability * 100}%` }} />
              </span>
              <span className={styles.percent}>{Math.round(probability * 100)}%</span>
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 && (
        <ComboField
          label="קטגוריית נעדר"
          value={category}
          onChange={setCategory}
          options={CATEGORY_OPTIONS}
          noneLabel="לא ידוע"
        />
      )}
      <SelectField
        label="ניידות"
        value={mobility}
        onChange={setMobility}
        options={MOBILITY_OPTIONS}
        noneLabel="לא צוין"
      />
      <div className={styles.row}>
        <Button variant="primary" onPress={approve}>
          אישור הפרופיל
        </Button>
        <Button onPress={onBack}>חזרה</Button>
      </div>
    </>
  );
}
