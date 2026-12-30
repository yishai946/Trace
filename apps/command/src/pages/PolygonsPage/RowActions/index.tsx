import type { MissionPolygon, PolygonStatus } from '@trace/schemas';
import { Button } from '../../../components/Button';
import { CheckIcon, EditShapeIcon, TrashIcon, UndoIcon } from '../../../components/icons';
import { Tip } from '../../../components/Tip';
import { ConfirmPopover } from './ConfirmPopover';
import styles from './RowActions.module.css';

/** What the search areas page can do to a polygon: the same actions as its Inspector on the map (UC-C06, UC-C07). */
export interface PolygonRowActions {
  /** A change is being saved, or there is no connection: every action waits. */
  disabled: boolean;
  /** Completed, or back to Active; `confirmed` once the commander accepted that searchers' tasks end. */
  onSetStatus: (polygon: MissionPolygon, status: 'active' | 'completed', confirmed: boolean) => void;
  /** Opens the map with the polygon's boundary being edited. */
  onEditBoundary: (polygon: MissionPolygon) => void;
  onDelete: (polygon: MissionPolygon) => void;
  /** Deletes the marked polygons together; the server keeps those with active searchers. */
  onDeleteMany: (polygonIds: string[]) => void;
}

interface RowActionsProps {
  polygon: MissionPolygon;
  /** The display status: Completed offers "back to Active". */
  status: PolygonStatus;
  /** Assigned searchers whose search task is still open: Completed ends their tasks. */
  openTasks: number;
  actions: PolygonRowActions;
}

/** The row's actions as icon buttons with a tooltip: Completed (or back to Active), edit the boundary and delete. */
export function RowActions({ polygon, status, openTasks, actions }: RowActionsProps) {
  const { disabled } = actions;
  // Not yet calculated shows as 0% on the map, so it warns like a real 0%.
  const uncovered = polygon.coverage === null || polygon.coverage === 0;
  const blocked = polygon.activeSearchers > 0;

  return (
    <div role="group" aria-label={`פעולות על ${polygon.name}`} className={styles.actions}>
      {status === 'completed' ? (
        <Tip label="החזר לפעיל">
          <Button
            variant="icon"
            aria-label="החזר לפעיל"
            onPress={() => actions.onSetStatus(polygon, 'active', false)}
            isDisabled={disabled}
          >
            <UndoIcon />
          </Button>
        </Tip>
      ) : openTasks > 0 || uncovered ? (
        <ConfirmPopover
          label="סמן כהושלם"
          title="אישור סימון כהושלם"
          className={styles.complete}
          icon={<CheckIcon />}
          disabled={disabled}
          confirm={{
            label: openTasks > 0 ? 'סמן כהושלם ושלח הודעה' : 'סמן כהושלם בכל זאת',
            variant: 'primary',
            onConfirm: () => actions.onSetStatus(polygon, 'completed', openTasks > 0),
          }}
        >
          {uncovered && <p className={styles.hint}>ב"{polygon.name}" הכיסוי הוא 0%: עדיין לא נסרק שטח.</p>}
          {openTasks > 0 && (
            <p className={styles.hint}>
              ב"{polygon.name}" {openTasks === 1 ? 'יש מחפש פעיל אחד' : `יש ${openTasks} מחפשים פעילים`}. סימון כהושלם
              יסיים את משימות החיפוש שלהם וישלח להם הודעה.
            </p>
          )}
        </ConfirmPopover>
      ) : (
        <Tip label="סמן כהושלם">
          <Button
            variant="icon"
            className={styles.complete}
            aria-label="סמן כהושלם"
            onPress={() => actions.onSetStatus(polygon, 'completed', false)}
            isDisabled={disabled}
          >
            <CheckIcon />
          </Button>
        </Tip>
      )}
      <Tip label="ערוך גבול">
        <Button
          variant="icon"
          aria-label="ערוך גבול"
          onPress={() => actions.onEditBoundary(polygon)}
          isDisabled={disabled}
        >
          <EditShapeIcon />
        </Button>
      </Tip>
      <ConfirmPopover
        label="מחק"
        title="אישור מחיקה"
        className={styles.delete}
        icon={<TrashIcon />}
        disabled={disabled}
        confirm={
          blocked ? null : { label: 'מחק פוליגון', variant: 'danger', onConfirm: () => actions.onDelete(polygon) }
        }
      >
        <p className={styles.hint}>
          {blocked
            ? 'מחיקה חסומה כל עוד יש מחפש פעיל. היסטוריית כיסוי ודיווחים נשמרת.'
            : `למחוק את "${polygon.name}"? היסטוריית כיסוי ודיווחים נשמרת.`}
        </p>
      </ConfirmPopover>
    </div>
  );
}
