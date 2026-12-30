import { Button as AriaButton } from 'react-aria-components';
import { Button } from '../../components/Button';
import type { ZoneLevel } from '../smartSplit';
import styles from './SmartSplitPanel.module.css';
import { ZoneChoice } from './ZoneChoice';

interface DivisionChoiceProps {
  level: ZoneLevel;
  onLevel: (level: ZoneLevel) => void;
  onSmart: () => void;
  onProbability: () => void;
  onCancel: () => void;
}

/** The first step of dividing the search into areas: which way, and in which zone. Nothing is calculated until one is chosen. */
export function DivisionChoice({ level, onLevel, onSmart, onProbability, onCancel }: DivisionChoiceProps) {
  return (
    <section className={styles.panel} aria-label="חלוקה לאזורי חיפוש">
      <h2 className={styles.title}>חלוקה לאזורי חיפוש</h2>
      <p className={styles.note}>איך לחלק את השטח?</p>
      <div role="group" aria-label="סוג החלוקה" className={styles.choices}>
        <AriaButton className={styles.option} onPress={onSmart}>
          <strong>חלוקה חכמה</strong>
          <span className={styles.meta}>הצעה של האזורים שהכי כדאי לחפש עכשיו, לפי הסתברות, שטח והמחפשים שבמסע</span>
        </AriaButton>
        <AriaButton className={styles.option} onPress={onProbability}>
          <strong>לפי הסתברות</strong>
          <span className={styles.meta}>אזור אחד לפי טבעות ההסתברות במפה</span>
        </AriaButton>
      </div>
      <p className={styles.note}>החלוקה החכמה פועלת רק בתוך האזור שנבחר:</p>
      <ZoneChoice level={level} onLevel={onLevel} />
      <div className={styles.actions}>
        <Button variant="secondary" onPress={onCancel}>
          ביטול
        </Button>
      </div>
    </section>
  );
}
