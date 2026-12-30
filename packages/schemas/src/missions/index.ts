import {
  MAX_DESTINATION_LENGTH,
  MISSION_STATUSES,
  MISSION_STOP_REASONS,
  MOBILITY_LEVELS,
  PARTICIPATION_STATUSES,
  TERRAIN_TYPES,
  TRAVEL_DIRECTIONS,
  hasLpbCategory,
  SUGGESTED_PROFILE_FIELDS,
} from '@trace/domain';
import { z } from 'zod';
import { IsoDateTime, NotInTheFuture } from '../datetime';
import { LngLat, PointGeometry } from '../geo';

export const MissionStatus = z.enum(MISSION_STATUSES).meta({ id: 'MissionStatus' });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable()
    .default(null);

// Request bodies with defaults or transforms have no OpenAPI component id: their input and output differ.

/** An optional value from a list; null clears it. */
const optionalChoice = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.enum(values).nullable().default(null);

/**
 * The behavioural profile of the missing person (UC-C21). Every value is optional so a mission is created at once
 * (decision 66). The category is one of the book's (`@trace/domain` lpb); null is "unknown", and then no map is made.
 */
export const MissionProfileInput = z.object({
  lpbCategory: z.string().refine(hasLpbCategory, { error: 'Unknown LPB category' }).nullable().default(null),
  terrainType: optionalChoice(TERRAIN_TYPES),
  mobility: optionalChoice(MOBILITY_LEVELS),
  destination: optionalText(MAX_DESTINATION_LENGTH),
  destinationPosition: LngLat.nullable().default(null),
  travelDirection: optionalChoice(TRAVEL_DIRECTIONS),
});

export const MissionProfile = z
  .object({
    lpbCategory: z.string().nullable(),
    terrainType: z.enum(TERRAIN_TYPES).nullable(),
    mobility: z.enum(MOBILITY_LEVELS).nullable(),
    destination: z.string().nullable(),
    destinationPosition: LngLat.nullable(),
    travelDirection: z.enum(TRAVEL_DIRECTIONS).nullable(),
  })
  .meta({ id: 'MissionProfile' });

/** Missing-person details from the new-mission screen (UC-C02). The photo is uploaded separately, after creation. */
export const MissingPersonInput = z.object({
  name: optionalText(120),
  age: z.number().int().min(0).max(130).nullable().default(null),
  disappearedAt: IsoDateTime.refine(NotInTheFuture, { error: 'disappearedAt cannot be in the future' })
    .nullable()
    .default(null),
  description: optionalText(2000),
  additionalInfo: optionalText(2000),
  profile: MissionProfileInput.prefault({}),
});

export const MissingPerson = z
  .object({
    name: z.string().nullable(),
    age: z.number().int().nullable(),
    disappearedAt: IsoDateTime.nullable(),
    description: z.string().nullable(),
    additionalInfo: z.string().nullable(),
    profile: MissionProfile,
    /** Where the photo is served (`GET /api/missions/:id/photo`), versioned so a replaced photo is fetched again. */
    photoUrl: z.string().nullable(),
  })
  .meta({ id: 'MissingPerson' });

export const Lkp = z.object({ position: PointGeometry, observedAt: IsoDateTime }).meta({ id: 'Lkp' });

const MissionName = z.string().trim().min(1, 'Mission name is required').max(120);

/** One LKP the mission had. Exactly one is current: the newest; the rest are history, shown dimmed (decision 58). */
export const LkpPoint = z
  .object({
    id: z.uuid(),
    position: PointGeometry,
    observedAt: IsoDateTime,
    current: z.boolean(),
    /** The sighting it came from, or null for the LKP set when the mission was created. */
    sightingId: z.uuid().nullable(),
    /** Who set it; null when unknown (points set before this was recorded). */
    setBy: z.string().nullable(),
    createdAt: IsoDateTime,
  })
  .meta({ id: 'LkpPoint' });

export const LkpPointList = z.array(LkpPoint).meta({ id: 'LkpPointList' });

/** A new mission starts active. The rally point is required (decision 91); the LKP may come later (UC-C04). */
export const CreateMissionBody = z.object({
  name: MissionName,
  missingPerson: MissingPersonInput.prefault({}),
  rallyPoint: PointGeometry,
  /** Required: the search is planned from it (UC-C02 step 2, decision 1). */
  lkp: Lkp.extend({ observedAt: IsoDateTime.refine(NotInTheFuture, { error: 'observedAt cannot be in the future' }) }),
});

/** UC-C05: the commander's new rally point. */
export const UpdateRallyPointBody = z.object({ rallyPoint: PointGeometry });

/**
 * UC-C03: the commander's edited mission name and missing-person details. It replaces them all: a field sent empty
 * or null is cleared. The photo is replaced separately (`PUT /missions/:id/photo`). `notifySearchers` marks the change
 * as significant (decision 34): the searchers get a push and the Timeline records it (decision 54).
 */
export const UpdateMissionDetailsBody = z.object({
  name: MissionName,
  missingPerson: MissingPersonInput,
  notifySearchers: z.boolean().default(false),
  /** The profile fields whose value was taken from a suggestion (UC-C22), for the Timeline. */
  fromSuggestion: z.array(z.enum(SUGGESTED_PROFILE_FIELDS)).optional(),
});

/**
 * UC-C16: the commander ends the mission because the missing person was found. Where and when they were found are
 * required (decision 97); the note is optional.
 */
export const EndMissionLocatedBody = z.object({
  position: PointGeometry,
  locatedAt: IsoDateTime,
  note: optionalText(2000),
});

/** How a mission that ended as "located" ended (UC-C16): where and when the missing person was found. */
export const MissionLocated = z
  .object({
    position: PointGeometry,
    locatedAt: IsoDateTime,
    note: z.string().nullable(),
    /** When the commander ended the mission. */
    endedAt: IsoDateTime,
  })
  .meta({ id: 'MissionLocated' });

export const MissionStopReason = z.enum(MISSION_STOP_REASONS).meta({ id: 'MissionStopReason' });

/** UC-C17: the commander ends the mission without locating the missing person. A reason from the list is required (decision 96). */
export const StopMissionBody = z.object({
  reason: MissionStopReason,
  note: optionalText(2000),
});

/** How a mission that ended as "search stopped" ended (UC-C17): the reason, the note and when. */
export const MissionStopped = z
  .object({
    reason: MissionStopReason,
    note: z.string().nullable(),
    /** When the commander ended the mission. */
    endedAt: IsoDateTime,
  })
  .meta({ id: 'MissionStopped' });

/** Who runs the mission, for the searchers to call (UC-F14). The phone is empty until the commander has one. */
export const MissionCommander = z
  .object({ name: z.string(), phoneNumber: z.string().nullable() })
  .meta({ id: 'MissionCommander' });

export const Mission = z
  .object({
    id: z.uuid(),
    name: z.string(),
    status: MissionStatus,
    joinCode: z.string(),
    /**
     * Where the signed-in searcher stands in the mission, in their list of missions only: `ended` is a mission they
     * left, or were removed from, which belongs in their history while it goes on (UC-F15).
     */
    myParticipationStatus: z.enum(PARTICIPATION_STATUSES).optional(),
    commander: MissionCommander,
    missingPerson: MissingPerson,
    rallyPoint: PointGeometry,
    /** The current LKP; earlier ones are kept as history. */
    lkp: Lkp.nullable(),
    /** Set once the mission ended as located (`ended_located`); null otherwise. */
    located: MissionLocated.nullable(),
    /** Set once the search was stopped (`ended_stopped`); null otherwise. */
    stopped: MissionStopped.nullable(),
    createdAt: IsoDateTime,
    updatedAt: IsoDateTime,
  })
  .meta({ id: 'Mission' });

export const MissionList = z.array(Mission).meta({ id: 'MissionList' });

/**
 * What the missions list shows beside each mission (wireframe Cd02): how many searchers took part and the mission's
 * Coverage, the average of its polygons' Coverage weighted by their area; null while no polygon has one yet.
 */
export const MissionOverview = z
  .object({
    missionId: z.uuid(),
    searcherCount: z.number().int().min(0),
    coverage: z.number().int().min(0).max(100).nullable(),
  })
  .meta({ id: 'MissionOverview' });

export const MissionOverviewList = z.array(MissionOverview).meta({ id: 'MissionOverviewList' });

export const MissionParams = z.object({ missionId: z.uuid() });

export type MissionOverview = z.infer<typeof MissionOverview>;
export type MissionStatus = z.infer<typeof MissionStatus>;
export type MissionProfile = z.infer<typeof MissionProfile>;
export type MissingPerson = z.infer<typeof MissingPerson>;
export type CreateMissionBody = z.input<typeof CreateMissionBody>;
export type Lkp = z.infer<typeof Lkp>;
export type LkpPoint = z.infer<typeof LkpPoint>;
export type EndMissionLocatedBody = z.input<typeof EndMissionLocatedBody>;
export type StopMissionBody = z.input<typeof StopMissionBody>;
export type MissionStopped = z.infer<typeof MissionStopped>;
export type MissionStopReason = z.infer<typeof MissionStopReason>;
export type MissionLocated = z.infer<typeof MissionLocated>;
export type UpdateRallyPointBody = z.input<typeof UpdateRallyPointBody>;
export type UpdateMissionDetailsBody = z.input<typeof UpdateMissionDetailsBody>;
export type Mission = z.infer<typeof Mission>;
