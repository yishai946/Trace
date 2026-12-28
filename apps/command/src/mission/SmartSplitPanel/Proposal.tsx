import { Button } from '../../components/Button';
import type { useSmartSplit } from '../smartSplit';
import { AreaRow } from './AreaRow';
import styles from './SmartSplitPanel.module.css';

const MESSAGES = {
  no_map: 'אין עדיין מפת הסתברות.',
  level_unavailable: 'המפה לא מגיעה לרמה הזאת. בחרו רמה נמוכה יותר.',
  too_large: 'השטח גדול מדי לחלוקה. בחרו רמה נמוכה יותר.',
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

/** What the server proposed: the areas to review, what was left out, or why there is nothing to show. */
export function Proposal({ split }: { split: ReturnType<typeof useSmartSplit> }) {
  const { response, kept } = split;
  const message = response && response.status !== 'ready' ? MESSAGES[response.status] : null;
  const leftOut = leftOutOf(response?.leftOut);
  return (
    <>
      {split.loading && (
        <p role="status" className={styles.note}>
          מחשב…
        </p>
      )}
      {split.failed && (
        <p role="alert" className={styles.error}>
          החלוקה נכשלה.{' '}
          <Button variant="secondary" size="sm" onPress={split.retry}>
            נסו שוב
          </Button>
        </p>
      )}
      {message && <p className={styles.note}>{message}</p>}
      {response?.status === 'ready' && response.areas.length === 0 && (
        <p className={styles.note}>אין שטח לחלק ברמה הזאת.</p>
      )}
      {kept.length > 0 && (
        <ol className={styles.list}>
          {kept.map((area) => (
            <AreaRow key={area.priority} area={area} onRemove={() => split.remove(area.priority)} />
          ))}
        </ol>
      )}
      {leftOut.length > 0 && <p className={styles.note}>לא נכללו: {leftOut.join(', ')}</p>}
    </>
  );
}
