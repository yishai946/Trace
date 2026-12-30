import type { MissionPolygon } from '@trace/schemas';
import { percentOf } from '../../map/probability/percent';
import type { PolygonPriority } from '../polygonPriority';
import styles from './PolygonInspector.module.css';

/** The polygon's numbers: its coverage, what it holds of the probability map, and who searches in it. */
export function Facts({ polygon, priority }: { polygon: MissionPolygon; priority?: PolygonPriority }) {
  return (
    <dl className={styles.facts}>
      <div>
        <dt>כיסוי שטח האזור</dt>
        <dd>{polygon.coverage === null ? 'טרם חושב' : `${Math.round(polygon.coverage)}%`}</dd>
      </div>
      {priority && (
        <>
          <div>
            <dt>הסתברות התחלתית (POA)</dt>
            <dd>{percentOf(priority.initial)}</dd>
          </div>
          <div>
            <dt>הסתברות עכשיו (POA)</dt>
            <dd>{percentOf(priority.current)}</dd>
          </div>
          <div>
            <dt>צפיפות</dt>
            <dd>{percentOf(priority.density)} לקמ״ר</dd>
          </div>
        </>
      )}
      <div>
        <dt>מחפשים פעילים</dt>
        <dd>{polygon.activeSearchers}</dd>
      </div>
    </dl>
  );
}
