import { percentOf } from '../../map/probability/percent';
import type { PolygonPriority } from '../../mission/polygonPriority';

/** POA per square kilometer. */
export function Density({ priority }: { priority: PolygonPriority | undefined }) {
  if (!priority) return <span>—</span>;
  return <span>{percentOf(priority.density)} לקמ״ר</span>;
}
