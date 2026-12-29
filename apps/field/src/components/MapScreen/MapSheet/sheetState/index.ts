import type { MissionPolygon, OwnParticipation } from '@trace/schemas';
import { isolate } from '../../../../i18n/rtl';
import type { MissionEnd } from '../../../../mission/missionEnd';
import type { BadgeTone } from '../../../Badge';

/** What the sheet is about now; each phase has its own main action. */
export type SheetPhase =
  'ready' | 'searching' | 'paused' | 'finished' | 'finishedPaused' | 'missionPaused' | 'missionEnded';

/**
 * What the commander did to the whole mission comes before the searcher's own status: a paused mission stops the search
 * whatever that status says (UC-C15), and sends also a searcher who finished to the Rally Point.
 */
export function sheetPhase(taskStatus: string | null, missionPaused: boolean, end: MissionEnd): SheetPhase {
  if (end) return 'missionEnded';
  if (taskStatus === 'finished') return missionPaused ? 'finishedPaused' : 'finished';
  if (missionPaused) return 'missionPaused';
  return taskStatus === 'searching' || taskStatus === 'paused' ? taskStatus : 'ready';
}

export interface SheetText {
  tone: BadgeTone;
  title: string;
  detail: string;
}

/** "מדרון דרומי, 3 מחפשים בפוליגון"; without a name while the polygons load, rather than a wrong one. */
function placeText(participation: OwnParticipation, polygons: MissionPolygon[]): string {
  const polygon = polygons.find((p) => p.id === participation.polygonId);
  if (!polygon) return 'הפוליגון שלך נטען…';
  const { activeSearchers: count } = polygon;
  return `${isolate(polygon.name)}, ${count === 1 ? 'מחפש אחד' : `${count} מחפשים`} בפוליגון`;
}

interface SheetTextInput {
  phase: SheetPhase;
  end: MissionEnd;
  participation: OwnParticipation;
  polygons: MissionPolygon[];
  /** Nothing blocks "התחל חיפוש". */
  canStart: boolean;
}

/** The one place that says the state of the search: its title and one line under it (#1144). */
export function sheetText({ phase, end, participation, polygons, canStart }: SheetTextInput): SheetText {
  const place = placeText(participation, polygons);
  const back = 'הפסק לחפש וחזור מהשטח.';
  switch (phase) {
    case 'missionEnded':
      return end?.kind === 'stopped'
        ? { tone: 'warn', title: 'החיפוש הופסק', detail: end.reason ? `${isolate(end.reason)}. ${back}` : back }
        : { tone: 'ok', title: 'הנעדר אותר', detail: `המסע הסתיים. ${back}` };
    case 'missionPaused':
      return {
        tone: 'warn',
        title: 'המסע מושהה',
        detail: 'חזור לנקודת הכינוס והמתן. אחרי החידוש לוחצים שוב על "התחל חיפוש".',
      };
    case 'finishedPaused':
      return {
        tone: 'warn',
        title: 'המסע מושהה',
        detail: 'החיפוש שלך הסתיים. חזור לנקודת הכינוס והמתן להחלטת המנהל.',
      };
    case 'searching':
      return { tone: 'ok', title: 'בחיפוש', detail: place };
    case 'paused':
      return { tone: 'warn', title: 'בהשהיה', detail: 'מעקב המיקום כבוי עד שתמשיך.' };
    case 'finished':
      return { tone: 'neutral', title: 'החיפוש הסתיים', detail: 'השיבוץ נשאר, והמנהל יחליט מה הלאה.' };
    case 'ready':
      return { tone: 'accent', title: canStart ? 'מוכן להתחיל' : 'שובצת לפוליגון', detail: place };
  }
}
