import { isValidPolygon } from '@trace/geo';
import type { MissionPolygon } from '@trace/schemas';
import styles from '../App.module.css';
import { BoundaryEditBar } from '../../mission/BoundaryEditBar';
import type { usePolygonEdit } from './usePolygonEdit';

type PolygonEdit = ReturnType<typeof usePolygonEdit>;

/** The bar that replaces the other panels while a polygon's boundary is edited. */
export function BoundaryEditSlot({
  polygon,
  selected,
  draft,
  offline,
}: {
  polygon: PolygonEdit;
  selected: MissionPolygon;
  draft: Parameters<typeof isValidPolygon>[0];
  offline: boolean;
}) {
  return (
    <div className={styles.editBar}>
      <BoundaryEditBar
        name={selected.name}
        outside={polygon.outside}
        invalid={!isValidPolygon(draft)}
        busy={polygon.busy}
        offline={offline}
        error={polygon.error}
        onCancel={polygon.cancelBoundaryEdit}
        onSave={polygon.saveBoundary}
      />
    </div>
  );
}
