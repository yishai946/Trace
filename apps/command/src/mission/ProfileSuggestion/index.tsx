import { isLowConfidence, optionsToShow } from '@trace/domain';
import type { ProfileSuggestion } from '@trace/schemas';
import { Button } from '../../components/Button';
import type { ProfileFormFields } from '../missingPersonForm';
import { adoptAll, adoptValue, SUGGESTED_FIELDS, valueLabel } from './adopt';
import styles from './ProfileSuggestion.module.css';

export const SUGGESTION_NOTE = 'זו הצעה, לא עובדה. מידע ממשפחה עלול להיות שגוי. רק מה שתאמצו ייכנס לטופס.';
export const NOT_ENOUGH_MESSAGE = 'אין מספיק מידע בתיאור כדי להציע. הוסיפו פרטים או מלאו ידנית.';

interface ProfileSuggestionPanelProps {
  suggestion: ProfileSuggestion;
  /** Puts the adopted values in the form; nothing is saved until the commander saves. */
  onAdopt: (changes: Partial<ProfileFormFields>) => void;
  onDismiss: () => void;
}

const percent = (probability: number) => `${Math.round(probability * 100)}%`;

/**
 * A suggested profile (UC-C22): the best value of each field with its probability, or the best three when the
 * confidence is low. The commander adopts one value, all of them, or ignores the suggestion.
 */
export function ProfileSuggestionPanel({ suggestion, onAdopt, onDismiss }: ProfileSuggestionPanelProps) {
  const fields = SUGGESTED_FIELDS.filter(({ field }) => suggestion[field].length > 0);
  return (
    <section className={styles.panel} role="group" aria-label="הצעת פרופיל">
      <div className={styles.head}>
        <h3 className={styles.title}>הצעת פרופיל</h3>
        <div>
          {fields.length > 1 && (
            <Button size="sm" variant="primary" onPress={() => onAdopt(adoptAll(suggestion))}>
              אמץ הכל
            </Button>
          )}{' '}
          <Button size="sm" onPress={onDismiss}>
            התעלם
          </Button>
        </div>
      </div>
      {fields.length === 0 ? (
        <p className={styles.note} role="status">
          {NOT_ENOUGH_MESSAGE}
        </p>
      ) : (
        <>
          <p className={styles.note}>{SUGGESTION_NOTE}</p>
          <ul className={styles.rows}>
            {fields.map(({ field, label }) => (
              <li key={field} className={styles.row}>
                <span className={styles.field}>{label}</span>
                {optionsToShow(suggestion[field]).map((option) => (
                  <Button
                    key={option.value}
                    size="sm"
                    aria-label={`אמץ ${label}: ${valueLabel(field, option.value)}`}
                    onPress={() => onAdopt(adoptValue(field, option.value))}
                  >
                    {valueLabel(field, option.value)}{' '}
                    <span className={styles.percent}>{percent(option.probability)}</span>
                  </Button>
                ))}
                {isLowConfidence(suggestion[field]) && <span className={styles.low}>ביטחון נמוך</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
