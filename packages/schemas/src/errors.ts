import { z } from 'zod';

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'MISSION_NOT_ACTIVE',
  'MISSION_ENDED',
  'MISSION_FULL',
  /** A searcher tried too many wrong join codes; Retry-After says how long to wait (#789). */
  'TOO_MANY_JOIN_ATTEMPTS',
  'PARTICIPATION_ENDED',
  /** A mission cannot end while a searcher has not ended their activity; details.searchers lists them (#391). */
  'SEARCHERS_IN_FIELD',
  'SOS_ACTIVE',
  'POLYGON_NOT_FOUND',
  /** Start Search needs an assignment (UC-F06). */
  'NOT_ASSIGNED',
  /** Start Search needs a task at Ready: it is already searching, paused or finished (UC-F06). */
  'TASK_NOT_READY',
  /** Pause needs a task at Searching (UC-F07). */
  'TASK_NOT_SEARCHING',
  /** Resume needs a task at Paused (UC-F07). */
  'TASK_NOT_PAUSED',
  /** Finish Search needs a task at Searching or Paused (UC-F08). */
  'TASK_NOT_ACTIVE',
  'INVALID_GEOMETRY',
  'POLYGON_HAS_ACTIVE_SEARCHERS',
  'POLYGON_SEARCHERS_ACTIVE',
  'INVALID_STATUS_CHANGE',
  'SEARCHERS_OUTSIDE_POLYGON',
  /** A boundary change that leaves an Offline searcher outside is blocked until they are back (decision 86). */
  'SEARCHER_OFFLINE',
  /** Splitting a polygon into scan routes needs at least one searcher assigned to it (#605); the code keeps its name. */
  'TOO_FEW_SEARCHERS',
  /** Too little of the polygon is ground to walk (water, steep) to split a route to every searcher (#974). */
  'NO_WALKABLE_GROUND',
  'UNSUPPORTED_PHOTO',
  'PHOTO_TOO_LARGE',
  'SIGHTING_NOT_LKP_CANDIDATE',
  'SIGHTING_IS_LKP',
  /** The report id belongs to a report of another searcher or mission. */
  'REPORT_ID_TAKEN',
  /** The id belongs to a sighting of another reporter or mission. */
  'SIGHTING_ID_TAKEN',
  /** No active searcher matches the message's target. */
  'NO_RECIPIENTS',
  /** Only a critical message can be acknowledged (decision 27). */
  'MESSAGE_NOT_CRITICAL',
  /** The phone number already belongs to another account. */
  'PHONE_IN_USE',
  /** The email already belongs to another account (an admin creating a commander, UC-C31). */
  'EMAIL_IN_USE',
  /** An outside service (the profile suggestion, #587) is down, slow or not set up; the manual way still works. */
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;

export const ErrorCode = z.enum(ERROR_CODES).meta({ id: 'ErrorCode' });

/** The one error shape every endpoint returns. `details` depends on `code`. */
export const ApiError = z
  .object({
    error: z.object({
      code: ErrorCode,
      message: z.string(),
      details: z.unknown().optional(),
    }),
  })
  .meta({ id: 'ApiError' });

export type ErrorCode = z.infer<typeof ErrorCode>;
export type ApiError = z.infer<typeof ApiError>;
