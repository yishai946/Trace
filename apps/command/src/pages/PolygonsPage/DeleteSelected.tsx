import type { PolygonRosterRow } from '../../mission/polygonRoster';
import { TrashIcon } from '../../components/icons';
import { countOf } from '../../plural';
import type { PolygonRowActions } from './RowActions';
import { ConfirmPopover } from './RowActions/ConfirmPopover';
import type { Selection } from './useSelection';
import styles from './RowActions/RowActions.module.css';
import pageStyles from './PolygonsPage.module.css';

interface DeleteSelectedProps {
  rows: PolygonRosterRow[];
  selection: Selection;
  actions: PolygonRowActions;
}

/** How many areas are marked, with one delete for all of them after a single confirmation. */
export function DeleteSelected({ rows, selection, actions }: DeleteSelectedProps) {
  const polygons = rows.map((row) => row.polygon).filter((polygon) => selection.has(polygon.id));
  if (polygons.length === 0) return null;
  const kept = polygons.filter((polygon) => polygon.activeSearchers > 0).length;
  const deletable = polygons.length - kept;
  const areas = (count: number) => countOf(count, 'אזור אחד', 'אזורים');
  return (
    <>
      <span className={pageStyles.meta}>{countOf(polygons.length, 'נבחר אחד', 'נבחרו')}</span>
      <ConfirmPopover
        label="מחק את הנבחרים"
        title="אישור מחיקה"
        className={styles.delete}
        icon={<TrashIcon />}
        disabled={actions.disabled}
        confirm={
          deletable === 0
            ? null
            : {
                label: 'מחק',
                variant: 'danger',
                onConfirm: () => actions.onDeleteMany(polygons.map((polygon) => polygon.id)),
              }
        }
      >
        <p className={styles.hint}>
          {deletable === 0
            ? 'מחיקה חסומה כל עוד יש מחפש פעיל.'
            : `למחוק ${areas(deletable)}? היסטוריית כיסוי ודיווחים נשמרת.`}
          {deletable > 0 && kept > 0 && ` ${areas(kept)} עם מחפשים פעילים לא יימחקו.`}
        </p>
      </ConfirmPopover>
    </>
  );
}
