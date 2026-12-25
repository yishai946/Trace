import { Label, Radio, RadioGroup } from 'react-aria-components';
import { Button } from '../../components/Button';
import { percentOf } from '../../map/probability/percent';
import type { RecommendedPiece } from '../recommendedArea';
import styles from './RecommendedAreaPanel.module.css';

interface RecommendedAreaPanelProps {
  /** The Containment levels the map reaches. */
  levels: readonly number[];
  level: number | null;
  onLevel: (level: number) => void;
  /** The pieces the level splits into, the largest first, and the one drawn now. */
  pieces: readonly RecommendedPiece[];
  index: number;
  onIndex: (index: number) => void;
  busy: boolean;
  /** No connection: saving waits for it (UC-C01). */
  offline: boolean;
  error: string | null;
  onSave: () => void;
  onClose: () => void;
}

const levelName = (level: number) => `${Math.round(level * 100)}%`;
const squareKm = (value: number) => `${value < 10 ? value.toFixed(1) : Math.round(value)} קמ״ר`;

/** Proposes a search area from the recommended area (UC-C25): the level, the piece, what it holds, then save or close. */
export function RecommendedAreaPanel({
  levels,
  level,
  onLevel,
  pieces,
  index,
  onIndex,
  busy,
  offline,
  error,
  onSave,
  onClose,
}: RecommendedAreaPanelProps) {
  const piece = pieces[index];
  return (
    <section className={styles.panel} aria-label="אזור חיפוש מהאזור המומלץ">
      <h2 className={styles.title}>אזור חיפוש מהאזור המומלץ</h2>
      <RadioGroup
        className={styles.levels}
        orientation="horizontal"
        value={level === null ? '' : String(level)}
        onChange={(next) => onLevel(Number(next))}
      >
        <Label className={styles.label}>כמה מההסתברות לכלול (Containment)</Label>
        <div className={styles.choices}>
          {levels.map((l) => (
            <Radio key={l} value={String(l)} className={styles.choice}>
              {levelName(l)}
            </Radio>
          ))}
        </div>
      </RadioGroup>
      {piece ? (
        <>
          <p className={styles.facts}>
            {squareKm(piece.squareKm)}, מחזיק כ־{percentOf(piece.poa)} מההסתברות.
          </p>
          {pieces.length > 1 && (
            <div className={styles.pieces}>
              <Button variant="secondary" size="sm" isDisabled={index === 0} onPress={() => onIndex(index - 1)}>
                הקודם
              </Button>
              <span role="status">
                חלק {index + 1} מתוך {pieces.length}
              </span>
              <Button
                variant="secondary"
                size="sm"
                isDisabled={index === pieces.length - 1}
                onPress={() => onIndex(index + 1)}
              >
                הבא
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className={styles.facts}>המפה לא מגיעה לרמה הזאת. בחרו רמה נמוכה יותר.</p>
      )}
      <p className={styles.note}>
        זאת הצעה בלבד: אחרי השמירה אפשר לערוך את הגבול ולשבץ מחפשים. TRACE לא יוצרת אזורים בעצמה.
      </p>
      {offline && <p className={styles.note}>אין חיבור לאינטרנט. אפשר לשמור כשהחיבור יחזור.</p>}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <Button variant="secondary" onPress={onClose}>
          ביטול
        </Button>
        <Button variant="primary" isDisabled={!piece || busy || offline} onPress={onSave}>
          שמור כאזור חיפוש
        </Button>
      </div>
    </section>
  );
}
