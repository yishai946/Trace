import { MOVE_STATUSES } from '@trace/domain';
import { z } from 'zod';
import { IsoDateTime } from '../datetime';

export const MoveStatus = z.enum(MOVE_STATUSES).meta({ id: 'MoveStatus' });

/** One searcher to move: to another polygon, or with `polygonId` null back to the rally point. */
export const MoveLine = z.object({ participantId: z.uuid(), polygonId: z.uuid().nullable() }).meta({ id: 'MoveLine' });

export const RequestMovesBody = z.object({
  moves: z
    .array(MoveLine)
    .min(1)
    .max(100)
    .refine((moves) => new Set(moves.map((m) => m.participantId)).size === moves.length, 'A searcher appears twice'),
});

/**
 * What happened to a line: `applied` at once (the searcher had no polygon), `pending` the searcher's confirmation, or
 * `unchanged` (they are already there).
 */
export const MoveResult = z
  .object({
    participantId: z.uuid(),
    outcome: z.enum(['applied', 'pending', 'unchanged']),
    moveId: z.uuid().nullable(),
  })
  .meta({ id: 'MoveResult' });

export const RequestMovesResponse = z.object({ results: z.array(MoveResult) }).meta({ id: 'RequestMovesResponse' });

/** A move the commander still follows: waiting for the searcher, or one that could not be done. */
export const MoveOrder = z
  .object({
    id: z.uuid(),
    participantId: z.uuid(),
    fromPolygonId: z.uuid(),
    /** Null: back to the rally point. */
    toPolygonId: z.uuid().nullable(),
    status: MoveStatus,
    /** The error code that stopped a failed move; null otherwise. */
    failure: z.string().nullable(),
    createdAt: IsoDateTime,
    /** When the searcher's app got the message, and when they read it; null until then. */
    deliveredAt: IsoDateTime.nullable(),
    readAt: IsoDateTime.nullable(),
  })
  .meta({ id: 'MoveOrder' });

export const MoveOrderList = z.object({ moves: z.array(MoveOrder) }).meta({ id: 'MoveOrderList' });

export const MoveParams = z.object({ missionId: z.uuid(), moveId: z.uuid() });

export type MoveLine = z.infer<typeof MoveLine>;
export type MoveResult = z.infer<typeof MoveResult>;
export type MoveOrder = z.infer<typeof MoveOrder>;
