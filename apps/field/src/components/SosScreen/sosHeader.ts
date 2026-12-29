import type { Sos } from '@trace/schemas';
import { isolate, ltr, RLM } from '../../i18n/rtl';
import { formatTime } from '../../mission/missionArea';

/** The SOS screen's bar: who an SOS would reach, or since when the active one is on (Fm12). */
export function sosHeader(
  active: Sos | null,
  polygonName: string | null,
  undelivered: boolean,
): { title: string; subtitle: string } {
  if (active) return { title: `${RLM}SOS פעיל`, subtitle: `הופעל ${ltr(formatTime(active.activatedAt))}` };
  if (undelivered) return { title: `${RLM}SOS`, subtitle: `ה-${ltr('SOS')} לא נמסר` };
  return {
    title: `${RLM}SOS`,
    subtitle: polygonName ? `נשלח למנהל ולמחפשים בפוליגון ${isolate(polygonName)}` : 'נשלח למנהל',
  };
}
