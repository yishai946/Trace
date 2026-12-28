import { Button } from '../../components/Button';
import styles from '../App.module.css';

interface DivisionModesProps {
  /** Null while the commander has not chosen. */
  mode: 'smart' | 'probability' | null;
  onSmart: () => void;
  onProbability: () => void;
}

/** The two ways to divide the search into areas: the smart split (the default) or an area by the probability. */
export function DivisionModes({ mode, onSmart, onProbability }: DivisionModesProps) {
  return (
    <div role="group" aria-label="סוג החלוקה" className={styles.modes}>
      <Button
        variant={mode === 'smart' ? 'primary' : 'secondary'}
        size="sm"
        aria-pressed={mode === 'smart'}
        onPress={onSmart}
      >
        חלוקה חכמה
      </Button>
      <Button
        variant={mode === 'probability' ? 'primary' : 'secondary'}
        size="sm"
        aria-pressed={mode === 'probability'}
        onPress={onProbability}
      >
        לפי הסתברות
      </Button>
    </div>
  );
}
