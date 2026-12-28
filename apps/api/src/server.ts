import { buildApp } from './app';
import { createDb } from './db';
import { loadEnv } from './env';
import { createJobs } from './jobs';
import { escalateGpsLoss } from './modules/gpsLoss';
import { updatePolygonCoverage } from './modules/polygons/polygons.coverage';
import { loadMissionTerrain } from './modules/terrain/terrain.onDemand';
import { requestMissingTerrain } from './modules/terrain';
import { databaseLimitBytes } from './modules/terrain/terrain.room';
import { productionTerrainSources } from './modules/terrain/terrain.sources.production';
import {
  RECONCILE_EVERY_MS,
  refreshOutdatedMaps,
  refreshTimeLimitedMaps,
  refreshProbability,
  requestMissingMaps,
  requestProbability,
} from './modules/probability';
import { alertLostContact } from './modules/lostContact';
import { flushMonitoring, reportError } from './monitoring';

const env = loadEnv();
const database = createDb(env.DATABASE_URL);
const jobs = createJobs(env.DATABASE_URL);
const { app, deps } = await buildApp({
  env,
  db: database.db,
  connectivityCheckMs: 30_000,
  gpsLossScheduler: env.GPS_LOST_ESCALATION_SECONDS ? jobs.scheduler : undefined,
  coverageScheduler: jobs.coverageScheduler,
  terrainSources: productionTerrainSources(),
  terrainScheduler: jobs.terrainScheduler,
  probabilityScheduler: jobs.probabilityScheduler,
});

const shutdown = async () => {
  await app.close();
  await jobs.stop();
  await database.close();
  await flushMonitoring();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

try {
  await jobs.start(
    {
      refreshCoverage: (polygonId) => updatePolygonCoverage(deps, polygonId),
      loadTerrain: async (missionId) => {
        await loadMissionTerrain(database.db, productionTerrainSources({ keepBlocks: true }), missionId, {
          maxDatabaseBytes: databaseLimitBytes(env.NODE_ENV, env.TERRAIN_MAX_DATABASE_MB),
        });
        // The terrain is there now: the map made without it is made again with it.
        await requestProbability(deps, missionId);
      },
      refreshProbability: (missionId) => refreshProbability(deps, missionId),
      escalate: env.GPS_LOST_ESCALATION_SECONDS ? (job) => escalateGpsLoss(deps, job) : undefined,
      alertLostContact: env.LOST_CONTACT_AFTER_SECONDS ? () => alertLostContact(deps) : undefined,
    },
    app.log,
  );
  await app.listen({ host: env.HOST, port: env.PORT });
  // Maps made with older parameters are made again in the background; the server does not wait for them.
  // Then, now and every few minutes, a mission whose request was lost gets its map asked for again.
  const checkMaps = () =>
    requestMissingTerrain(deps)
      .then(() => requestMissingMaps(deps))
      .then(() => refreshTimeLimitedMaps(deps))
      .catch((error: unknown) => app.log.warn({ err: error }, 'Missing or time-limited maps not refreshed'));
  void refreshOutdatedMaps(deps)
    .catch((error: unknown) => app.log.warn({ err: error }, 'Outdated maps not refreshed'))
    .then(checkMaps);
  setInterval(() => void checkMaps(), RECONCILE_EVERY_MS).unref();
} catch (error) {
  app.log.fatal(error);
  reportError(error, { requestId: 'startup' });
  await flushMonitoring();
  process.exit(1);
}
