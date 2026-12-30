import { moveMessage } from '@trace/domain';
import type { MoveLine, MoveResult, TimelineEvent } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import type { Tx } from '../../db';
import { moveOrders, polygons } from '../../db/schema';
import { AppError } from '../../errors';
import { storeMessage, type StoredMessage } from '../messages/messages.store';
import { assertNoActiveSos } from '../participants/participants.activeSos';
import { applyAssignment, type AssignmentChange } from '../participants/participants.applyAssignment';
import { lockAssignmentOf } from '../participants/participants.lock';
import { assertMovable } from '../participants/participants.movable';
import { recordEvent } from '../timeline/timeline.service';
import { cancelPendingMoves } from './moves.cancel';

/** What a request of moves wrote, to announce after the commit. */
export interface RequestedMoves {
  results: MoveResult[];
  assignments: AssignmentChange[];
  messages: StoredMessage[];
  events: TimelineEvent[];
}

export interface MovesInput {
  missionId: string;
  commanderId: string;
  moves: readonly MoveLine[];
}

/**
 * Carries out a list of moves inside the caller's transaction, all or none (decision 140). A searcher without a polygon
 * is assigned at once. An assigned one gets a move order and a critical message, and stays where they are until they
 * confirm it; an earlier pending order of theirs is replaced. Refused for a searcher who is offline (decision 86) or
 * has an active SOS.
 */
export async function createMoveOrders(
  tx: Tx,
  { missionId, commanderId, moves }: MovesInput,
  connected: ReadonlySet<string>,
): Promise<RequestedMoves> {
  const requested: RequestedMoves = { results: [], assignments: [], messages: [], events: [] };
  // Searchers are locked in one order, so two lists at once cannot wait for each other.
  for (const move of [...moves].sort((a, b) => a.participantId.localeCompare(b.participantId))) {
    await moveOne(tx, { missionId, commanderId, move, connected, requested });
  }
  return requested;
}

interface OneMove {
  missionId: string;
  commanderId: string;
  move: MoveLine;
  connected: ReadonlySet<string>;
  requested: RequestedMoves;
}

async function moveOne(tx: Tx, { missionId, commanderId, move, connected, requested }: OneMove): Promise<void> {
  const { participantId, polygonId } = move;
  const participation = await lockAssignmentOf(tx, missionId, participantId);
  const done = (outcome: MoveResult['outcome'], moveId: string | null = null) =>
    void requested.results.push({ participantId, outcome, moveId });

  if (participation.status !== 'assigned' || !participation.polygonId) {
    if (polygonId === null) return done('unchanged');
    const change = await applyAssignment(tx, { missionId, participantId, polygonId, commanderId }, connected);
    if (change) requested.assignments.push(change);
    return done(change ? 'applied' : 'unchanged');
  }
  // Already where the line puts them: an order to somewhere else is taken back, and they are told.
  if (participation.polygonId === polygonId) {
    requested.messages.push(
      ...(await cancelPendingMoves(tx, { missionId, participationId: participantId, notifiedBy: commanderId })),
    );
    return done('unchanged');
  }
  await assertNoActiveSos(tx, participantId);
  await assertMovable(tx, participation, connected);
  const name = polygonId === null ? null : await targetName(tx, missionId, polygonId);
  // The new message takes the place of the earlier one, so there is no separate word that it was cancelled.
  requested.messages.push(
    ...(await cancelPendingMoves(tx, { missionId, participationId: participantId, notifiedBy: null })),
  );
  const message = await storeMessage(tx, {
    missionId,
    sentBy: commanderId,
    urgency: 'critical',
    body: moveMessage(name),
    target: { kind: 'searcher', participantId },
    recipientIds: [participantId],
  });
  const [order] = await tx
    .insert(moveOrders)
    .values({
      missionId,
      participationId: participantId,
      fromPolygonId: participation.polygonId,
      toPolygonId: polygonId,
      messageId: message.message.id,
      createdBy: commanderId,
    })
    .returning({ id: moveOrders.id });
  if (!order) throw new Error('Move order insert returned no row');
  requested.messages.push(message);
  requested.events.push(
    await recordEvent(tx, {
      missionId,
      actor: { role: 'commander', userId: commanderId },
      type: 'message.sent',
      subject: { kind: 'message', id: message.message.id, label: null },
      details: { urgency: 'critical', recipients: 1 },
    }),
  );
  return done('pending', order.id);
}

async function targetName(tx: Tx, missionId: string, polygonId: string): Promise<string> {
  const [polygon] = await tx
    .select({ name: polygons.name, status: polygons.status })
    .from(polygons)
    .where(and(eq(polygons.id, polygonId), eq(polygons.missionId, missionId), isNull(polygons.deletedAt)));
  if (!polygon) throw new AppError(404, 'POLYGON_NOT_FOUND', 'The polygon is not on the mission map');
  // A move never brings a Completed area back by itself: the commander returns it to Active first.
  if (polygon.status === 'completed') {
    throw new AppError(409, 'INVALID_STATUS_CHANGE', 'The polygon is Completed');
  }
  return polygon.name;
}
