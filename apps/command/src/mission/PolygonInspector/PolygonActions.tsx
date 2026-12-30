import { useId } from 'react';
import { Button } from '../../components/Button';
import { EditShapeIcon, TrashIcon } from '../../components/icons';
import { Tip } from '../../components/Tip';
import styles from './PolygonInspector.module.css';
import { StatusActions } from './StatusActions';
import { useConfirmFocus } from './useConfirmFocus';

interface PolygonActionsProps {
  polygonName: string;
  /** The display status: Completed offers "back to Active". */
  status: React.ComponentProps<typeof StatusActions>['status'];
  coverage: number | null;
  /** Assigned searchers (any task status): deleting is blocked while there are some. */
  activeSearchers: number;
  /** Assigned searchers whose search task is still open: Completed ends their tasks. */
  openTasks: number;
  finishedSearchers: number;
  busy: boolean;
  onEditBoundary: () => void;
  onDelete: () => void;
  onSetStatus: React.ComponentProps<typeof StatusActions>['onSetStatus'];
}

/** The Inspector's actions: Completed (or back to Active), edit the boundary and delete, as a row of icon buttons. */
export function PolygonActions({
  polygonName,
  activeSearchers,
  openTasks,
  busy,
  onEditBoundary,
  onDelete,
  ...status
}: PolygonActionsProps) {
  const { confirming, cancelRef, triggerRef, open, cancel } = useConfirmFocus();
  const blockedHintId = useId();
  const blocked = activeSearchers > 0;

  if (confirming) {
    return (
      <div role="group" aria-label="אישור מחיקה" className={styles.confirm}>
        <p className={styles.hint}>למחוק את "{polygonName}"? היסטוריית כיסוי ודיווחים נשמרת.</p>
        <div className={styles.row}>
          <Button ref={cancelRef} onPress={cancel} isDisabled={busy}>
            בטל
          </Button>
          <Button variant="danger" onPress={onDelete} isDisabled={busy}>
            מחק פוליגון
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <StatusActions polygonName={polygonName} activeSearchers={openTasks} busy={busy} {...status}>
        <Tip label="ערוך גבול">
          <Button
            variant="icon"
            size="sm"
            className={styles.edit}
            aria-label="ערוך גבול"
            onPress={onEditBoundary}
            isDisabled={busy}
          >
            <EditShapeIcon />
          </Button>
        </Tip>
        <Tip label="מחק">
          <Button
            ref={triggerRef}
            variant="icon"
            size="sm"
            className={styles.delete}
            aria-label="מחק"
            aria-describedby={blocked ? blockedHintId : undefined}
            onPress={open}
            isDisabled={busy || blocked}
          >
            <TrashIcon />
          </Button>
        </Tip>
      </StatusActions>
      {blocked && (
        <p id={blockedHintId} className={`${styles.hint} ${styles.below}`}>
          מחיקה חסומה כל עוד יש מחפש פעיל. היסטוריית כיסוי ודיווחים נשמרת.
        </p>
      )}
    </>
  );
}
