import { formatLatLng, type LngLat } from '@trace/geo';
import { isolate, ltr } from '../../i18n/rtl';
import type { LocationMode } from '../../sightings/draft';

interface Input {
  position: LngLat | null;
  placed: { polygon?: { name: string } | null; outsideOwn?: boolean } | null;
  mode: LocationMode;
  locating: boolean;
}

/** The line under the sighting's map: where the point is, or why there is none. */
export function describePlace({ position, placed, mode, locating }: Input): string {
  if (position) {
    const polygon = placed?.polygon ? `, פוליגון ${isolate(placed.polygon.name)}` : '';
    const outside = placed?.outsideOwn ? ', מחוץ לפוליגון שלך' : '';
    return `${ltr(formatLatLng(position))}${polygon}${outside}`;
  }
  if (mode === 'map') return 'יש להקיש על המפה במקום שבו נראה הנעדר.';
  return locating ? 'מאתר את המיקום שלך…' : 'המיקום שלך לא זמין. יש לבחור את המקום במפה.';
}
