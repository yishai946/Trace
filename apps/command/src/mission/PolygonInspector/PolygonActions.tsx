import { useState } from 'react';
import { Button } from '../../components/Button';
import { PencilIcon, TrashIcon } from '../../components/icons';
import { Tip } from '../../components/Tip';
import styles from './PolygonInspector.module.css';
import { StatusActions } from './StatusActions';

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
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const blocked = activeSearchers > 0;

  if (confirmingDelete) {
    return (
      <div role="group" aria-label="אישור מחיקה" className={styles.confirm}>
        <p className={styles.hint}>למחוק את "{polygonName}"? היסטוריית מסלולים ודיווחים נשמרת.</p>
        <div className={styles.row}>
          <Button onPress={() => setConfirmingDelete(false)} isDisabled={busy}>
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
            className={styles.edit}
            aria-label="ערוך גבול"
            onPress={onEditBoundary}
            isDisabled={busy}
          >
            <PencilIcon />
          </Button>
        </Tip>
        <Tip label="מחק">
          <Button
            variant="icon"
            className={styles.delete}
            aria-label="מחק"
            onPress={() => setConfirmingDelete(true)}
            isDisabled={busy || blocked}
          >
            <TrashIcon />
          </Button>
        </Tip>
      </StatusActions>
      {blocked && <p className={styles.hint}>מחיקה חסומה כל עוד יש מחפש פעיל. היסטוריית מסלולים ודיווחים נשמרת.</p>}
    </>
  );
}
