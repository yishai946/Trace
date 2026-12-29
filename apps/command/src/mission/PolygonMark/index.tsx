import type { LngLatPolygon } from '@trace/geo';
import type { PolygonStatus } from '@trace/schemas';
import { outlinePath } from './outlinePath';
import styles from './PolygonMark.module.css';

export const POLYGON_STATUS_LABEL: Record<PolygonStatus, string> = {
  unassigned: 'לא משובץ',
  active: 'פעיל',
  completed: 'הושלם',
};

/** The polygon icon: the area's own outline, so it is recognised on the map, tinted by its display status. */
export function PolygonMark({ status, geometry }: { status: PolygonStatus; geometry: LngLatPolygon }) {
  return (
    <span className={styles.mark} data-status={status} aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        fillRule="evenodd"
      >
        <path d={outlinePath(geometry)} />
      </svg>
    </span>
  );
}
