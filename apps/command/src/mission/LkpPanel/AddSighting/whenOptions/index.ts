import { dateLabel } from '../../../timeLabel';
import { nowLocal } from '../../sightingForm';

export type WhenId = 'now' | 'm5' | 'm15' | 'h1' | 'exact';

/** The quick answers to "when was it seen?": a label and how many minutes before saving. */
export const WHEN_CHIPS: readonly { id: Exclude<WhenId, 'exact'>; label: string; minutesAgo: number }[] = [
  { id: 'now', label: 'עכשיו', minutesAgo: 0 },
  { id: 'm5', label: 'לפני 5 דק׳', minutesAgo: 5 },
  { id: 'm15', label: 'לפני 15 דק׳', minutesAgo: 15 },
  { id: 'h1', label: 'לפני שעה', minutesAgo: 60 },
];

/** The sighting time as the date field holds it (`YYYY-MM-DDTHH:mm`, Israel time) for a chip or an exact entry. */
export function observedAtFor(when: WhenId, exact: string, now: Date = new Date()): string {
  if (when === 'exact') return exact;
  const chip = WHEN_CHIPS.find((c) => c.id === when);
  return nowLocal(new Date(now.getTime() - (chip?.minutesAgo ?? 0) * 60_000));
}

/** `21:34 · 05/12/2026` for a `YYYY-MM-DDTHH:mm` value, or an empty string for an empty value. */
export function observedAtLabel(local: string): string {
  const [date, time] = local.split('T');
  if (!date || !time) return '';
  return `${time} · ${dateLabel(date)}`;
}
