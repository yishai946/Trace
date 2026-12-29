import { isMissionEnded } from '@trace/domain';
import type { MissionStatus } from '@trace/schemas';
import type { BadgeTone } from '../components/Badge';

/** A mission's status in a word, for the badge beside its name. */
export function statusBadge(status: MissionStatus): { label: string; tone: BadgeTone } {
  if (status === 'active') return { label: 'פעיל', tone: 'ok' };
  if (isMissionEnded(status)) return { label: 'הסתיים', tone: 'neutral' };
  return { label: 'מושהה', tone: 'warn' };
}
