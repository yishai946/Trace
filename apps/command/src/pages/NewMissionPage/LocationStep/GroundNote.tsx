import type { LngLat } from '@trace/geo';
import { useGroundAt } from '../../../admin/profileQueries';
import { MountainIcon } from './MountainIcon';
import styles from './LocationStep.module.css';

/**
 * The ground type worked out from the last known point (decision 127), as soon as it is placed. Where no terrain is
 * stored yet it says it will be known once the mission is open, and nothing blocks.
 */
export function GroundNote({ point }: { point: LngLat }) {
  const ground = useGroundAt(point);
  if (ground.isError) return null;
  const label = ground.isPending ? 'מחשב…' : (ground.data?.reason ?? 'ייקבע אחרי פתיחת המסע');
  return (
    <div className={styles.ground} role="status">
      <MountainIcon />
      <div>
        <b>סוג שטח</b>
        <span>{label}</span>
      </div>
      <span className={styles.badge}>אוטומטי</span>
    </div>
  );
}
