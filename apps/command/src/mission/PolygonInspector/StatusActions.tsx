import type { PolygonStatus } from '@trace/schemas';
import type { ReactNode } from 'react';
import { Button } from '../../components/Button';
import { CheckIcon, UndoIcon } from '../../components/icons';
import { Tip } from '../../components/Tip';
import styles from './PolygonInspector.module.css';
import { useConfirmFocus } from './useConfirmFocus';

interface StatusActionsProps {
  status: PolygonStatus;
  polygonName: string;
  /** Percent of the area covered, or null when not yet calculated. */
  coverage: number | null;
  /** Assigned searchers whose search task is still open: Completed ends their tasks. */
  activeSearchers: number;
  /** Assigned searchers whose task is finished: returning to Active can restart them. */
  finishedSearchers: number;
  busy: boolean;
  /** The other icon buttons of the row, after the status one. */
  children?: ReactNode;
  onSetStatus: (status: 'active' | 'completed', confirmed: boolean, restartSearchers?: boolean) => void;
}

/** Marks a polygon Completed at any Coverage, with a warning when searchers are active, or returns it to Active. */
export function StatusActions({
  status,
  polygonName,
  coverage,
  activeSearchers,
  finishedSearchers,
  busy,
  children,
  onSetStatus,
}: StatusActionsProps) {
  const { confirming, cancelRef, triggerRef, open, close, cancel } = useConfirmFocus();

  if (status === 'completed') {
    return (
      <>
        <div className={styles.iconRow}>
          <Tip label="החזר לפעיל">
            <Button
              variant="icon"
              size="sm"
              aria-label="החזר לפעיל"
              onPress={() => onSetStatus('active', false)}
              isDisabled={busy}
            >
              <UndoIcon />
            </Button>
          </Tip>
          {children}
        </div>
        {finishedSearchers > 0 && (
          <Button className={styles.below} onPress={() => onSetStatus('active', false, true)} isDisabled={busy}>
            {finishedSearchers === 1
              ? 'החזר לפעיל והפעל מחדש משימה של מחפש אחד'
              : `החזר לפעיל והפעל מחדש משימות של ${finishedSearchers} מחפשים`}
          </Button>
        )}
        <p className={`${styles.hint} ${styles.below}`}>הפוליגון הושלם. הכיסוי נשמר וממשיך להצטבר.</p>
      </>
    );
  }

  // Not yet calculated shows as 0% on the map, so it warns like a real 0%.
  const uncovered = coverage === null || coverage === 0;

  const confirmation = confirming && (
    <div
      role="group"
      aria-label="אישור סימון כהושלם"
      className={styles.confirm}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        // Escape closes only this confirmation, not a drawing that may be active on the map.
        e.stopPropagation();
        if (!busy) cancel();
      }}
    >
      {uncovered && <p className={styles.hint}>ב"{polygonName}" הכיסוי הוא 0%: עדיין לא נסרק שטח.</p>}
      {activeSearchers > 0 && (
        <p className={styles.hint}>
          ב"{polygonName}" {activeSearchers === 1 ? 'יש מחפש פעיל אחד' : `יש ${activeSearchers} מחפשים פעילים`}. סימון
          כהושלם יסיים את משימות החיפוש שלהם וישלח להם הודעה.
        </p>
      )}
      <div className={styles.row}>
        <Button ref={cancelRef} onPress={cancel} isDisabled={busy}>
          בטל
        </Button>
        <Button
          variant="primary"
          onPress={() => {
            close();
            onSetStatus('completed', activeSearchers > 0);
          }}
          isDisabled={busy}
        >
          {activeSearchers > 0 ? 'סמן כהושלם ושלח הודעה' : 'סמן כהושלם בכל זאת'}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <div className={styles.iconRow}>
        <Tip label="סמן כהושלם">
          <Button
            ref={triggerRef}
            variant="icon"
            size="sm"
            className={styles.complete}
            aria-label="סמן כהושלם"
            onPress={() => (activeSearchers > 0 || uncovered ? open() : onSetStatus('completed', false))}
            isDisabled={busy || confirming}
          >
            <CheckIcon />
          </Button>
        </Tip>
        {children}
      </div>
      {confirmation}
    </>
  );
}
