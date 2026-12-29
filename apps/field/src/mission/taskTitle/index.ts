import type { OwnParticipation } from '@trace/schemas';
import { isolate } from '../../i18n/rtl';

/** The searcher's own task in one line, outside the map: "בחיפוש, ואדי צפוני". Without a name until it is known. */
export function taskTitle(taskStatus: OwnParticipation['taskStatus'], polygonName: string | undefined): string {
  const name = polygonName ? isolate(polygonName) : null;
  const titles = { searching: 'בחיפוש', paused: 'בהשהיה', finished: 'החיפוש הסתיים' };
  if (taskStatus === 'searching' || taskStatus === 'paused' || taskStatus === 'finished') {
    return [titles[taskStatus], name].filter(Boolean).join(', ');
  }
  return name ? `שיבוץ לפוליגון ${name}` : 'שובצת לפוליגון';
}
