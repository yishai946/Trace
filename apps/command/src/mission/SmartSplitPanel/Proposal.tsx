import { Button } from '../../components/Button';
import { PanelTabs } from '../../components/PanelTabs';
import type { useSmartSplit, ZoneLevel } from '../smartSplit';
import { Areas } from './Areas';
import { WaveSummary } from './WaveSummary';
import styles from './SmartSplitPanel.module.css';

const MESSAGES = {
  no_map: 'אין עדיין מפת הסתברות.',
  level_unavailable: 'המפה לא מגיעה לרמה של חלוקה.',
  too_large: 'השטח גדול מדי לחלוקה אוטומטית.',
} as const;

const squareKm = (value: number) => `${value < 10 ? value.toFixed(1) : Math.round(value)} קמ״ר`;

type LeftOut = NonNullable<ReturnType<typeof useSmartSplit>['response']>['leftOut'];

/** What the proposal left out, in words: ground an area already holds, and ground that cannot be searched on foot. */
function leftOutOf(left: LeftOut | undefined): string[] {
  if (!left) return [];
  return [
    left.inAreasSquareKm > 0 ? `${squareKm(left.inAreasSquareKm)} באזורים קיימים` : '',
    left.unsearchableSquareKm > 0 ? `${squareKm(left.unsearchableSquareKm)} שאינם ניתנים לסריקה` : '',
  ].filter((text) => text !== '');
}

interface ProposalProps {
  split: ReturnType<typeof useSmartSplit>;
  level: ZoneLevel;
  onLevel: (level: ZoneLevel) => void;
  onRecommended: () => void;
  busy: boolean;
  offline: boolean;
  onSave: () => void;
}

/** What the server proposed: the areas to review in one tab, and what the proposal is made of in the other. */
export function Proposal({ split, level, onLevel, onRecommended, busy, offline, onSave }: ProposalProps) {
  const { response, kept } = split;
  const message = response && response.status !== 'ready' ? MESSAGES[response.status] : null;
  const leftOut = leftOutOf(response?.leftOut);
  return (
    <>
      {split.loading && (
        <p role="status" className={styles.status}>
          מחשב…
        </p>
      )}
      {split.failed && (
        <p role="alert" className={`${styles.status} ${styles.error}`}>
          החלוקה נכשלה.{' '}
          <Button variant="secondary" size="sm" onPress={split.retry}>
            נסו שוב
          </Button>
        </p>
      )}
      {message && <p className={styles.status}>{message}</p>}
      {split.editing && (
        <div role="status" className={styles.status}>
          גוררים את הנקודות במפה כדי להזיז את הגבול של אזור {split.editing.priority}. אזורים אחרים ייחתכו סביבו.
          <Button variant="primary" size="sm" onPress={split.finishEdit}>
            שמירת הגבול
          </Button>
          <Button variant="secondary" size="sm" onPress={split.cancelEdit}>
            ביטול
          </Button>
        </div>
      )}
      <PanelTabs
        label="ההצעה"
        tabs={[
          {
            id: 'areas',
            label: `אזורים (${kept.length})`,
            content: (
              <>
                {/* With nothing to review, why, and what to do about it. */}
                {kept.length === 0 && <WaveSummary split={split} level={level} onLevel={onLevel} />}
                <Areas split={split} busy={busy} offline={offline} onSave={onSave} />
              </>
            ),
          },
          {
            id: 'about',
            label: 'על ההצעה',
            content: (
              <>
                {kept.length > 0 && <WaveSummary split={split} level={level} onLevel={onLevel} />}
                {kept.some((area) => area.unmappedShare > 0) && (
                  <p className={styles.note}>באזורים המסומנים ייתכן שכבישים, נחלים, מים ושיפועים לא נלקחו בחשבון.</p>
                )}
                {leftOut.length > 0 && <p className={styles.note}>לא נכללו: {leftOut.join(', ')}</p>}
                <div className={styles.actions}>
                  <Button variant="secondary" size="sm" onPress={onRecommended}>
                    לפי הסתברות
                  </Button>
                  <Button variant="secondary" size="sm" isDisabled={busy} onPress={split.close}>
                    ביטול
                  </Button>
                </div>
              </>
            ),
          },
        ]}
      />
    </>
  );
}
