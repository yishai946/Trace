import { z } from 'zod';
import { IsoDateTime } from '../datetime';
import { MultiLineStringGeometry } from '../geo';

/** Narrowest and widest stripe spacing the commander may set, meters. */
export const SCAN_SPACING_MIN_METERS = 5;
export const SCAN_SPACING_MAX_METERS = 100;
/** Most points in one route: enough for a large polygon at the narrowest spacing. */
const ROUTE_POINTS_MAX = 20_000;

const Spacing = z.number().min(SCAN_SPACING_MIN_METERS).max(SCAN_SPACING_MAX_METERS);

/** POST .../scan-routes/proposal: an optional spacing; without it the land cover decides (#604). */
export const ProposeScanRoutesBody = z
  .object({ spacingMeters: Spacing.optional() })
  .meta({ id: 'ProposeScanRoutesBody' });

const RouteGeometry = MultiLineStringGeometry.refine(
  (route) => route.coordinates.reduce((sum, line) => sum + line.length, 0) <= ROUTE_POINTS_MAX,
  'The route has too many points',
);

/** One searcher's scan route in a polygon (#605). */
export const ScanRoute = z
  .object({
    participantId: z.uuid(),
    route: RouteGeometry,
    /** Walking time by Tobler's hiking function on the slope, seconds. */
    walkSeconds: z.number().int().min(0),
    lengthMeters: z.number().int().min(0),
    /** Mean grade walked, percent. */
    meanGradePercent: z.number().min(0),
  })
  .meta({ id: 'ScanRoute' });

/** What TRACE suggests: nothing is saved or sent until the commander approves it (#605). */
export const ScanRoutesProposal = z
  .object({
    polygonId: z.uuid(),
    spacingMeters: Spacing,
    routes: z.array(ScanRoute),
    /** The share of the polygon that is water or too steep (our estimate, #974): it gets no route, so it is not searched. */
    blockedShare: z.number().min(0).max(1),
    /** The share of the polygon the terrain layers have no data for: nothing was checked there. */
    unknownShare: z.number().min(0).max(1),
    /** The share of the polygon already searched: it gets no route, so nobody walks it again (#1049). */
    coveredShare: z.number().min(0).max(1),
  })
  .meta({ id: 'ScanRoutesProposal' });

/**
 * PUT .../scan-routes: the routes the commander approved, possibly with searchers swapped. Every searcher assigned to
 * the polygon gets exactly one route.
 */
export const SaveScanRoutesBody = z
  .object({ spacingMeters: Spacing, routes: z.array(ScanRoute).min(1) })
  .meta({ id: 'SaveScanRoutesBody' });

/**
 * The approved routes of a polygon. `stale` once its boundary changed after the approval: the commander is offered a
 * new split. `approvedAt` is null and `routes` empty while the polygon has none.
 */
export const PolygonScanRoutes = z
  .object({
    polygonId: z.uuid(),
    spacingMeters: Spacing.nullable(),
    approvedAt: IsoDateTime.nullable(),
    stale: z.boolean(),
    routes: z.array(ScanRoute),
  })
  .meta({ id: 'PolygonScanRoutes' });

/**
 * GET .../participation/scan-route: the signed-in searcher's own route in their polygon, or null while they have none
 * (#688). Searchers never see the others' routes (decision 32).
 */
export const OwnScanRoute = z
  .object({
    route: z.object({ polygonId: z.uuid(), stale: z.boolean(), route: ScanRoute }).nullable(),
  })
  .meta({ id: 'OwnScanRoute' });

export const ScanRoutesParams = z.object({ missionId: z.uuid(), polygonId: z.uuid() });

export type ProposeScanRoutesBody = z.infer<typeof ProposeScanRoutesBody>;
export type ScanRoute = z.infer<typeof ScanRoute>;
export type ScanRoutesProposal = z.infer<typeof ScanRoutesProposal>;
export type SaveScanRoutesBody = z.infer<typeof SaveScanRoutesBody>;
export type PolygonScanRoutes = z.infer<typeof PolygonScanRoutes>;
export type OwnScanRoute = z.infer<typeof OwnScanRoute>;
