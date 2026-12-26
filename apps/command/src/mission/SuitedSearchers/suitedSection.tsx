import { missingDataText } from '@trace/domain';
import type { MissionPolygon, Participant } from '@trace/schemas';
import type { AssignmentAdvice } from '../assignmentAdvice';
import { SuitedSearchers } from '.';

/** The suited-searchers section of the open polygon's Inspector (UC-C26): only for a commander, on an area still open. */
export function suitedSection(
  advice: AssignmentAdvice,
  participants: readonly Participant[],
  polygon: Pick<MissionPolygon, 'id' | 'status'>,
  canEdit: boolean,
) {
  if (!canEdit || polygon.status === 'completed') return undefined;
  return (
    <SuitedSearchers
      suited={advice.suitedSearchers(polygon.id)}
      waiting={participants.filter((p) => p.status === 'available').length}
      missing={missingDataText(advice.missingOf(polygon.id))}
    />
  );
}
