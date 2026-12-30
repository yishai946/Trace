import type { Sos } from '@trace/schemas';
import { isolate, ltr, RLM } from '../../i18n/rtl';
import { formatTime } from '../../mission/missionArea';

/** The SOS screen's bar: who an SOS would reach, that the last one reached no one, or since when one is active (Fm12). */
export function sosHeader(
  active: Sos | null,
  undelivered: boolean,
  polygonName: string | null,
): { title: string; subtitle: string } {
  if (active) return { title: `${RLM}SOS פעיל`, subtitle: `הופעל ${ltr(formatTime(active.activatedAt))}` };
  if (undelivered) return { title: `${RLM}SOS`, subtitle: 'לא נמסר לאף אחד' };
  return {
    title: `${RLM}SOS`,
    subtitle: polygonName ? `יישלח למנהל ולמחפשים בפוליגון ${isolate(polygonName)}` : 'יישלח למנהל',
  };
}
