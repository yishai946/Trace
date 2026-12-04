import { formatLatLng } from '@trace/geo';
import type { PointGeometry, Sighting } from '@trace/schemas';

export const coordinates = (point: PointGeometry) => formatLatLng(point.coordinates);

/** Who saw the missing person, as the list says it: a commander's own sighting is "מנהל" (decision 61). */
export function sourceLabel(sighting: Sighting): string {
  if (sighting.source === 'witness') return 'עד ראייה';
  return sighting.reportedBy.role === 'commander' ? 'מנהל' : 'מחפש';
}
