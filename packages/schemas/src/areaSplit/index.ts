import { z } from 'zod';
import { PolygonGeometry } from '../geo';
import { PROBABILITY_LEVELS } from '../probability';

/** What the commander asks for: how much of the probability to cover and how big one area may be. */
export const AreaSplitRequest = z
  .object({
    /** The Containment level the areas cover: the cells holding this much of the probability. */
    level: z.number().refine((level) => PROBABILITY_LEVELS.some((known) => known === level)),
    /** The most search time one area holds, in minutes of one team: what a team finishes in a shift. */
    maxMinutes: z.number().int().min(15).max(1440).default(180),
    /** The number of teams to split for; the areas are joined until there are no more than this many. */
    teams: z.number().int().min(1).max(50).optional(),
    /** How many areas to propose beyond the wave the mission's searchers call for ("suggest more areas"). */
    more: z.number().int().min(0).max(50).default(0),
    /** Free areas that are less relevant and being replaced: they do not count against the wave. */
    replacing: z.array(z.uuid()).max(500).default([]),
  })
  .meta({ id: 'AreaSplitRequest' });

/** One proposed search area. Nothing is saved: the commander edits and approves it (UC-C06). */
export const AreaSplitArea = z
  .object({
    /** 1 is the area most worth searching first (the most probability for its size). */
    priority: z.number().int().min(1),
    polygon: PolygonGeometry,
    squareKm: z.number().min(0),
    /** The probability the area holds now. */
    poa: z.number().min(0).max(1),
    /** Minutes one team needs to search it, by its size, cover and slope (our estimate). */
    minutes: z.number().min(0),
    /** Where it lies from the last known point: compass degrees (0 is north) and meters. */
    bearingDegrees: z.number().min(0).max(360),
    distanceMeters: z.number().min(0),
    /** The part of the area (0 to 1) whose mean slope is 20 degrees or more. */
    steepShare: z.number().min(0).max(1),
    /**
     * The part of the area (0 to 1) with no terrain data, e.g. farther from the last known point than terrain is loaded
     * (decision 135). There the split may miss roads, streams, water and slopes.
     */
    unmappedShare: z.number().min(0).max(1),
    /** Where it lies, for its name; absent after its border was edited, and the server finds it on saving. */
    place: z.string().max(60).optional(),
    /** One sentence on why it is worth searching, when the language model could phrase it. */
    reason: z.string().max(200).optional(),
    /** True when the area takes longer than asked, because a barrier or one very slow cell keeps it from splitting. */
    oversized: z.boolean(),
  })
  .meta({ id: 'AreaSplitArea' });

/**
 * The proposal is a wave, not the whole level: the areas most worth searching now, as many as the searchers on the
 * mission and the free areas it already has call for. The rest stays a heat map.
 */
export const AreaSplitWave = z
  .object({
    /** How many areas this wave holds, at most. */
    size: z.number().int().min(0),
    /** How many areas the whole level splits into. */
    total: z.number().int().min(0),
    /** The probability the areas of this wave hold, and what the rest of the level holds. */
    poaInWave: z.number().min(0),
    poaLeft: z.number().min(0),
    /** What the size came from: the searchers on the mission, and the saved areas nobody searches yet. */
    searchers: z.number().int().min(0),
    freeAreas: z.number().int().min(0),
  })
  .meta({ id: 'AreaSplitWave' });

export const AreaSplitResponse = z
  .object({
    /** `no_map`: no probability map yet. `level_unavailable`: the map does not reach this level. `too_large`: too many cells to split. */
    status: z.enum(['ready', 'no_map', 'level_unavailable', 'too_large']),
    areas: z.array(AreaSplitArea),
    /** Ground of the level that was left out, in square km: held by an area already, or not searchable on foot. */
    leftOut: z.object({ inAreasSquareKm: z.number().min(0), unsearchableSquareKm: z.number().min(0) }),
    wave: AreaSplitWave.optional(),
  })
  .meta({ id: 'AreaSplitResponse' });

export type AreaSplitRequest = z.output<typeof AreaSplitRequest>;
export type AreaSplitWave = z.output<typeof AreaSplitWave>;
export type AreaSplitArea = z.output<typeof AreaSplitArea>;
export type AreaSplitResponse = z.output<typeof AreaSplitResponse>;
