import type { Participant } from '@trace/schemas';
import { notFound } from '../../errors';
import type { ServiceDeps } from '../serviceDeps';
import { applyAssignment, publishAssignment, type AssignmentInput } from './participants.applyAssignment';
import { findParticipant } from './participants.read';

/**
 * Assigns a searcher to a polygon, or moves them to another one (UC-C09). Only the commander assigns (decision 7).
 * The searcher has one polygon and one search task at most (decision 40): a move ends the open assignment, which
 * stays in the history (decision 53), and starts a new task at Ready, so travelling between areas is not searching
 * and the searcher presses Start Search again (decision 28). The participation row is locked, so two assignments at
 * once cannot both win. An assigned searcher who is offline, out of reach mid-search, is not moved (decision 86, #791);
 * one still waiting for a polygon can get a first one.
 */
export async function assignParticipant(deps: ServiceDeps, input: AssignmentInput): Promise<Participant> {
  const connected = await deps.realtime.connectedSearcherIds(input.missionId);
  const change = await deps.db.transaction((tx) => applyAssignment(tx, input, connected));
  const participant = change
    ? await publishAssignment(deps, input.missionId, change)
    : await findParticipant(deps, input.missionId, input.participantId);
  if (!participant) throw notFound('Searcher');
  return participant;
}
