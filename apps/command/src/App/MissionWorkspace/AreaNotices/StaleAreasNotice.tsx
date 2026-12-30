import type { MissionPolygon } from '@trace/schemas';
import { useState } from 'react';
import { Button } from '../../../components/Button';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { usePolygonMutations } from '../../../mission/missionQueries';
import { dismissStale } from '../../../mission/staleAreas/dismissed';
import styles from '../../App.module.css';

interface StaleAreasNoticeProps {
  missionId: string;
  /** The less relevant areas. */
  polygons: readonly MissionPolygon[];
  /** Those of them nobody is assigned to and nothing was searched in. */
  replaceable: string[];
  /** Opens a proposal of areas in their place; nothing is removed by it. */
  onReplace: (ids: string[]) => void;
}

const countOf = (n: number) => (n === 1 ? 'אזור אחד' : `${n} אזורים`);

/** "Some areas are less relevant": it changes nothing by itself, and every removal is asked first. */
export function StaleAreasNotice({ missionId, polygons, replaceable, onReplace }: StaleAreasNoticeProps) {
  const [asking, setAsking] = useState(false);
  const { removeMany } = usePolygonMutations(missionId);
  const kept = polygons.length - replaceable.length;
  const names = polygons.filter((polygon) => replaceable.includes(polygon.id)).map((polygon) => polygon.name);
  return (
    <div role="status" className={styles.notice}>
      מפת החום התעדכנה:{' '}
      {polygons.length === 1
        ? 'אזור אחד פחות רלוונטי (מסומן במפה).'
        : `${polygons.length} אזורים פחות רלוונטיים (מסומנים במפה).`}
      {kept > 0 && ' אזור עם מחפשים או עם סריקה נשאר. מתוכו אפשר להעביר מחפשים.'}{' '}
      {replaceable.length > 0 && (
        <>
          <Button variant="primary" size="sm" onPress={() => onReplace(replaceable)}>
            הצע תחליפים
          </Button>{' '}
          <Button variant="secondary" size="sm" isDisabled={removeMany.isPending} onPress={() => setAsking(true)}>
            הסר שלא נסרקו ({replaceable.length})
          </Button>{' '}
        </>
      )}
      <Button
        variant="secondary"
        size="sm"
        onPress={() =>
          dismissStale(
            missionId,
            polygons.map((polygon) => polygon.id),
          )
        }
      >
        לא עכשיו
      </Button>
      {removeMany.isError && <p role="alert">האזורים לא הוסרו. אפשר לנסות שוב.</p>}
      {asking && (
        <ConfirmDialog
          title={`להסיר ${countOf(replaceable.length)}?`}
          confirmLabel="הסר"
          confirmVariant="danger"
          backLabel="ביטול"
          onBack={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            removeMany.mutate(replaceable);
          }}
        >
          {names.join(', ')}. אף אחד לא משובץ אליהם ולא נסרק בהם.
        </ConfirmDialog>
      )}
    </div>
  );
}
