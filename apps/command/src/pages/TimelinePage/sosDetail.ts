import type { Sos, TimelineEvent } from '@trace/schemas';
import { ROLE_LABELS } from '../../components/ProfileMenu';

/** The second line of an SOS row: what the searcher wrote, or the role of the commander who closed it. */
export function sosDetail(event: TimelineEvent, sos: Sos[] | undefined): string | undefined {
  if (event.type === 'sos.activated') {
    return event.details.message ? `הודעה מהמחפש: ${event.details.message}` : 'ללא הודעה';
  }
  if (event.type !== 'sos.closed' || event.actor.kind !== 'commander') return undefined;
  const closedBy = sos?.find((s) => s.id === event.subject.id)?.closedBy;
  return closedBy ? `${closedBy.name} (${ROLE_LABELS[closedBy.role]})` : undefined;
}
