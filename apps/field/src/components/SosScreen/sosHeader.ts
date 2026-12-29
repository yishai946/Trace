import type { Sos } from '@trace/schemas';
import { isolate, ltr } from '../../i18n/rtl';
import { formatTime } from '../../mission/missionArea';

/** The SOS screen's bar: who an SOS would reach, or since when the active one is on (Fm12). */
export function sosHeader(active: Sos | null, polygonName: string | null): { title: string; subtitle: string } {
  if (active) return { title: 'SOS פעיל', subtitle: `הופעל ${ltr(formatTime(active.activatedAt))}` };
  return {
    title: 'SOS',
    subtitle: polygonName ? `נשלח למנהל ולמחפשים בפוליגון ${isolate(polygonName)}` : 'נשלח למנהל',
  };
}
