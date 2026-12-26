import { percentOf } from '../../map/probability/percent';
import type { PolygonPriority } from '../../mission/polygonPriority';

/** The part of the probability map an area holds now; its first value is the title. */
export function Poa({ priority }: { priority: PolygonPriority | undefined }) {
  if (!priority) return <span>—</span>;
  return <span title={`בתחילה ${percentOf(priority.initial)}`}>{percentOf(priority.current)}</span>;
}
