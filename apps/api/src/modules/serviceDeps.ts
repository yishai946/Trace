import type { FastifyBaseLogger } from 'fastify';
import type { Db } from '../db';
import type { Realtime } from '../realtime';
import type { PhotoStorage } from '../storage';
import type { GpsLossConfig } from './gpsLoss';
import type { LostContactConfig } from './lostContact';
import type { PushNotifier } from './notifications/notifications.service';
import type { AreaNameChooser } from './areaNames/areaNames.choose';
import type { AreaDescriber } from './areaSplit/areaSplit.describe';
import type { CoverageScheduler } from './polygons/polygons.coverage';
import type { ProbabilityScheduler } from './probability/probability.scheduler';
import type { CategoryClassifier } from './profileQuestionnaire/classifier';
import type { TerrainSources } from './terrain/terrain.onDemand';
import type { TerrainScheduler } from './terrain/terrain.scheduler';

/** What a write service needs to publish after its transaction commits: realtime events, push, photo storage and the logger. */
export interface ServiceDeps {
  db: Db;
  realtime: Realtime;
  push: PushNotifier;
  photos: PhotoStorage;
  log: FastifyBaseLogger;
  /**
   * The GPS margin near a polygon border before a searcher counts as outside it (UC-S04, decision 14). The spec leaves
   * it TBD, so there is no default: unset means 0, the exact boundary.
   */
  outOfPolygonToleranceMeters?: number;
  /** Escalating a GPS loss to the commander (UC-S04, decision 42). Off when the time is not configured. */
  gpsLoss?: GpsLossConfig;
  /** Alerting the commander when a searcher sends no update (UC-S04, decision 44). Off when the time is not configured. */
  lostContact?: LostContactConfig;
  /** Recalculates a polygon's Coverage in the background. Without it the recalculation runs right after the upload. */
  coverageScheduler?: CoverageScheduler;
  /** Loads a mission's terrain in the background (#855). Without it nothing is loaded: the status stays `pending`. */
  terrainScheduler?: TerrainScheduler;
  /** Where terrain comes from, to load the ground around a point before its mission exists (UC-C02). Without it only stored terrain is read. */
  terrainSources?: TerrainSources;
  /** Calculates a mission's probability map in the background (#593). Without it the calculation runs right away. */
  probabilityScheduler?: ProbabilityScheduler;
  /** Decides the category from the case and the questionnaire answers (UC-C22). Without it the questionnaire answers 503. */
  categoryClassifier?: CategoryClassifier;
  /** Picks the clearest of the candidate names of a new area. Without it the first candidate is used. */
  areaNameChooser?: AreaNameChooser;
  /** Words a reason for each area of the smart split (decision 134). Without it the areas have none. */
  areaDescriber?: AreaDescriber;
}
