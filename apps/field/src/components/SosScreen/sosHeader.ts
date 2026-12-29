import type { Sos } from '@trace/schemas';
import { isolate, ltr } from '../../i18n/rtl';
import { formatTime } from '../../mission/missionArea';

// A title that starts with "SOS" would be laid out left to right and read backwards; the mark keeps it Hebrew.
const RLM = '\u200F';

/** The SOS screen's bar: who an SOS would reach, or since when the active one is on (Fm12). */
export function sosHeader(active: Sos | null, polygonName: string | null): { title: string; subtitle: string } {
  if (active) return { title: `${RLM}SOS פעיל`, subtitle: `הופעל ${ltr(formatTime(active.activatedAt))}` };
  return {
    title: `${RLM}SOS`,
    subtitle: polygonName ? `נשלח למנהל ולמחפשים בפוליגון ${isolate(polygonName)}` : 'נשלח למנהל',
  };
}
