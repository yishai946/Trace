import {
  MISSION_DETAIL_FIELDS,
  MISSION_PROFILE_FIELDS,
  MISSION_STOP_REASONS,
  MOBILITY_LEVELS,
  SUGGESTED_PROFILE_FIELDS,
  TERRAIN_TYPES,
  TIMELINE_EVENT_TYPES,
} from '@trace/domain';
import { z } from 'zod';
import { IsoDateTime } from '../datetime';
import { PROBABILITY_CHANGE_REASONS, ProbabilityLocated } from '../probability';
import { SightingSource } from '../sightings';

const callsign = z.number().int().min(0).max(99);

export const MissionDetailField = z.enum(MISSION_DETAIL_FIELDS).meta({ id: 'MissionDetailField' });
export const MissionProfileField = z.enum(MISSION_PROFILE_FIELDS).meta({ id: 'MissionProfileField' });

export const SuggestedProfileField = z.enum(SUGGESTED_PROFILE_FIELDS).meta({ id: 'SuggestedProfileField' });
export const TimelineEventType = z.enum(TIMELINE_EVENT_TYPES).meta({ id: 'TimelineEventType' });

/** Who performed the event, as they were at the time. `system` for events TRACE detects (Coverage, lost contact). */
export const TimelineActor = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('commander'), userId: z.uuid(), name: z.string() }),
    z.object({ kind: z.literal('searcher'), participantId: z.uuid(), callsign, name: z.string() }),
    z.object({ kind: z.literal('system') }),
  ])
  .meta({ id: 'TimelineActor' });

/** What the event affected, with its name at the time (polygons are renamed and deleted; history keeps the old name). */
export const TimelineSubject = z
  .object({
    kind: z.enum(['mission', 'lkp', 'polygon', 'participant', 'report', 'sighting', 'sos', 'message']),
    id: z.uuid(),
    label: z.string().nullable(),
    /** The searcher's callsign when the subject is a participant. */
    callsign: callsign.nullable(),
  })
  .meta({ id: 'TimelineSubject' });

const base = {
  id: z.uuid(),
  missionId: z.uuid(),
  occurredAt: IsoDateTime,
  actor: TimelineActor,
  subject: TimelineSubject,
};
const empty = z.object({});

// The issue that records a type may add fields to its details.
export const TimelineEvent = z
  .discriminatedUnion('type', [
    /** Subject: the mission (label = its name). Actor: the commander. */
    z.object({ ...base, type: z.literal('mission.created'), details: empty }),
    /** Subject: the mission. Actor: the commander. */
    z.object({ ...base, type: z.literal('mission.paused'), details: empty }),
    /** Subject: the mission. Actor: the commander. */
    z.object({ ...base, type: z.literal('mission.resumed'), details: empty }),
    /** Subject: the mission. Actor: the commander. */
    z.object({
      ...base,
      type: z.literal('mission.ended'),
      details: z.object({
        outcome: z.enum(['located', 'stopped']),
        /** Why the search was stopped (UC-C17); absent for `located`. */
        reason: z.enum(MISSION_STOP_REASONS).optional(),
        /** For `located`: where the missing person was found, against the last probability map (#599). */
        located: ProbabilityLocated.optional(),
      }),
    }),
    /**
     * Subject: the mission (label = its name after the change). Actor: the commander. Only when the commander chose to
     * notify the searchers (decisions 34, 54). `fields`: what changed, may be empty.
     */
    z.object({
      ...base,
      type: z.literal('mission.details_changed'),
      details: z.object({ fields: z.array(MissionDetailField) }),
    }),
    /** Subject: the mission (label = its name). Actor: the commander. Starts the probability map's calculation. */
    z.object({
      ...base,
      type: z.literal('mission.profile_changed'),
      details: z.object({
        fields: z.array(MissionProfileField).min(1),
        /** The changed values the commander took from a suggestion (UC-C22). */
        adopted: z
          .object({
            lpbCategory: z.string(),
            terrainType: z.enum(TERRAIN_TYPES),
            mobility: z.enum(MOBILITY_LEVELS),
          })
          .partial()
          .optional(),
      }),
    }),
    /**
     * Subject: the mission. Actor: the commander who asked for a suggested profile (UC-C22). `fields`: what got a
     * suggestion. Neither the text read nor the missing person's name is kept.
     */
    z.object({
      ...base,
      type: z.literal('mission.profile_suggested'),
      details: z.object({ fields: z.array(SuggestedProfileField).min(1) }),
    }),
    /**
     * Subject: the mission. Actor: the system. A new version of the probability map was calculated, with what changed
     * since the one before (#599). The first version and the coverage updates (UC-S06) are not recorded.
     */
    z.object({
      ...base,
      type: z.literal('probability.version_created'),
      details: z.object({ version: z.number().int(), reasons: z.array(z.enum(PROBABILITY_CHANGE_REASONS)).min(1) }),
    }),
    /** Subject: the LKP (label null). Actor: the commander or a searcher. */
    z.object({
      ...base,
      type: z.literal('lkp.changed'),
      details: z.object({ observedAt: IsoDateTime, previousObservedAt: IsoDateTime.nullable() }),
    }),
    /** Subject: the polygon (label = its name). Actor: the commander. */
    z.object({ ...base, type: z.literal('polygon.created'), details: empty }),
    /** Subject: the polygon. Actor: the commander. */
    z.object({
      ...base,
      type: z.literal('polygon.boundary_changed'),
      details: z.object({ searchersOutside: z.number().int().min(0) }),
    }),
    /** Subject: the polygon (label = its name at deletion). Actor: the commander. */
    z.object({ ...base, type: z.literal('polygon.deleted'), details: empty }),
    /**
     * Subject: the polygon. Actor: the commander (UC-C07). Marked Completed at any Coverage; `endedTasks`: the open
     * searcher tasks that ended with it (0 when none).
     */
    z.object({
      ...base,
      type: z.literal('polygon.completed'),
      details: z.object({ endedTasks: z.number().int().min(0) }),
    }),
    /** Subject: the polygon. Actor: the commander (UC-C07). A Completed polygon is Active again, by status or by assigning a searcher. */
    z.object({ ...base, type: z.literal('polygon.reactivated'), details: empty }),
    /** Subject: the polygon. Actor: a searcher. */
    z.object({ ...base, type: z.literal('search.started'), details: empty }),
    /** Subject: the polygon. Actor: a searcher. "סיימתי חיפוש" (UC-F08): the searcher stays assigned. */
    z.object({ ...base, type: z.literal('search.finished'), details: empty }),
    /** Subject: the polygon (label = its new name). Actor: the commander. History rows keep the name they had then. */
    z.object({ ...base, type: z.literal('polygon.renamed'), details: z.object({ previousName: z.string() }) }),
    /**
     * Subject: the participant. Actor: the commander (UC-C09). Assigned to a polygon, or moved from another one
     * (`previousPolygonName` is null for a first assignment).
     */
    z.object({
      ...base,
      type: z.literal('participant.assigned'),
      details: z.object({
        polygonId: z.uuid(),
        polygonName: z.string(),
        previousPolygonName: z.string().nullable(),
      }),
    }),
    /** Subject: the participant. Actor: the searcher (UC-F02). `rejoined`: they had ended their activity before. */
    z.object({ ...base, type: z.literal('participant.joined'), details: z.object({ rejoined: z.boolean() }) }),
    /**
     * Subject: the participant. Actor: the commander (UC-C18) or the searcher who left (UC-F15): Activity Ended.
     */
    z.object({ ...base, type: z.literal('participant.ended'), details: empty }),
    /** Subject: the participant. Actor: the commander took them off their polygon: waiting for an assignment again. */
    z.object({ ...base, type: z.literal('participant.unassigned'), details: z.object({ polygonName: z.string() }) }),
    /**
     * Subject: the message. Actor: the commander (UC-C12). `recipients`: how many searchers it was sent to; critical
     * messages are on the Timeline like the rest.
     */
    z.object({
      ...base,
      type: z.literal('message.sent'),
      details: z.object({ urgency: z.enum(['normal', 'important', 'critical']), recipients: z.number().int().min(1) }),
    }),
    /** Subject: the report (label = its summary). Actor: a searcher or the commander. */
    z.object({ ...base, type: z.literal('report.submitted'), details: empty }),
    /**
     * Subject: the sighting. Actor: a searcher (UC-F10) or the commander (UC-C04). `source`: the reporter saw it
     * themselves or a witness did. The sighting itself shows on the map, in the sightings list and in the details.
     */
    z.object({ ...base, type: z.literal('sighting.added'), details: z.object({ source: SightingSource }) }),
    /**
     * Subject: the sighting. Actor: the commander. The commander included the sighting in the heat map as a clue
     * (`included: true`) or took it out (UC-C29). `source` is the kind of report, which sets the clue's strength.
     */
    z.object({
      ...base,
      type: z.literal('sighting.heatmap_changed'),
      details: z.object({ included: z.boolean(), source: SightingSource }),
    }),
    /** Subject: the polygon. Actor: the system. The thresholds are fixed in the MVP (decision 55). */
    z.object({
      ...base,
      type: z.literal('coverage.threshold_reached'),
      details: z.object({ threshold: z.union([z.literal(80), z.literal(90)]) }),
    }),
    /**
     * Subject: the participant (label = name, with callsign). Actor: the system. The searcher went Offline: no live
     * connection and no update within the threshold (UC-C10).
     */
    z.object({ ...base, type: z.literal('contact.lost'), details: empty }),
    /** Subject: the participant. Actor: the system. A searcher recorded as Offline is online again (UC-C10). */
    z.object({ ...base, type: z.literal('contact.restored'), details: empty }),
    /**
     * Subject: the participant. Actor: the system. A searcher who is Searching moved outside the polygon they are
     * assigned to (UC-S04, decision 14): once, until they are back. `meters`: how far outside, rounded.
     */
    z.object({
      ...base,
      type: z.literal('searcher.left_polygon'),
      details: z.object({ polygonId: z.uuid(), polygonName: z.string(), meters: z.number().int().min(0) }),
    }),
    /** Subject: the participant. Actor: the system. The searcher recorded as outside is inside the polygon again. */
    z.object({
      ...base,
      type: z.literal('searcher.returned_to_polygon'),
      details: z.object({ polygonId: z.uuid(), polygonName: z.string() }),
    }),
    /**
     * Subject: the participant. Actor: the system. The searcher's phone fell below the low-battery threshold (UC-S04,
     * decision 45); `level` is the reading that crossed it, in percent.
     */
    z.object({
      ...base,
      type: z.literal('battery.low'),
      details: z.object({ level: z.number().int().min(0).max(100) }),
    }),
    /**
     * Subject: the participant. Actor: the system. The searcher's phone has had no GPS for the configured time (UC-S04,
     * decision 42): the escalation to the commander. `since`: when the GPS was lost.
     */
    z.object({
      ...base,
      type: z.literal('gps.lost_escalated'),
      details: z.object({ since: z.iso.datetime({ offset: true }) }),
    }),
    /**
     * Subject: the participant. Actor: the system. The searcher's phone has sent no update (GPS point or battery
     * report) for the configured time (UC-S04, decision 44). `lastUpdateAt`: the last update the server received.
     */
    z.object({
      ...base,
      type: z.literal('contact.no_updates'),
      details: z.object({ lastUpdateAt: z.iso.datetime({ offset: true }) }),
    }),
    /** Subject: the SOS (label = polygon name or null). Actor: a searcher. */
    z.object({ ...base, type: z.literal('sos.activated'), details: z.object({ message: z.string().nullable() }) }),
    /** Subject: the SOS (label = polygon name or null). Actor: the commander, or the searcher who sent it. */
    z.object({ ...base, type: z.literal('sos.closed'), details: empty }),
  ])
  .meta({ id: 'TimelineEvent' });

export const TimelineEventList = z.array(TimelineEvent).meta({ id: 'TimelineEventList' });

export type TimelineActor = z.infer<typeof TimelineActor>;
export type TimelineSubject = z.infer<typeof TimelineSubject>;
export type TimelineEvent = z.infer<typeof TimelineEvent>;
