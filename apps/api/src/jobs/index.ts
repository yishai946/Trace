import { PgBoss } from 'pg-boss';
import type { FastifyBaseLogger } from 'fastify';
import type { GpsLossJob, GpsLossOutcome, GpsLossScheduler } from '../modules/gpsLoss';
import type { CoverageScheduler } from '../modules/polygons/polygons.coverage';
import type { ProbabilityScheduler } from '../modules/probability/probability.scheduler';
import type { TerrainScheduler } from '../modules/terrain/terrain.scheduler';

/** The queue of delayed GPS-loss checks (UC-S04, decision 42). */
const GPS_LOSS_QUEUE = 'gps-loss-escalation';

/** The recurring scan for searchers who sent no update (UC-S04, decision 44). */
const LOST_CONTACT_QUEUE = 'lost-contact-alert';

/** How often the scan runs: every minute, so an alert is at most a minute late. */
const LOST_CONTACT_CRON = '* * * * *';

/** The recalculation of a polygon's Coverage after a batch of GPS points (UC-S02). */
const COVERAGE_QUEUE = 'coverage-refresh';

/** Batches that arrive within this time of each other are counted by one recalculation. */
const COVERAGE_DELAY_SECONDS = 2;

/** One polygon at a time: saving many at once queues many counts, and the database is small. */
const COVERAGE_CONCURRENCY = 1;

/** Loading the terrain of a mission's area from the public services (#855). */
const TERRAIN_QUEUE = 'terrain-load';

/**
 * The public services can be slow or down: try again many times, further apart each time, up to 5 minutes. A load takes
 * longer than pg-boss's 15 minutes when they are slow, and one that a deploy killed stops sending heartbeats, so it is
 * run again within minutes instead of when it would expire.
 */
const TERRAIN_JOB = {
  retryLimit: 8,
  retryDelay: 30,
  retryBackoff: true,
  retryDelayMax: 300,
  heartbeatSeconds: 60,
  expireInSeconds: 3600,
} as const;

/** Missions loaded at once; each load already makes many requests of its own, and writes much. */
const TERRAIN_CONCURRENCY = 1;

/** Calculating a mission's probability map (#593). */
const PROBABILITY_QUEUE = 'probability-refresh';

/** Changes that arrive within this time of each other are calculated once. */
const PROBABILITY_DELAY_SECONDS = 2;

/**
 * A calculation takes seconds. A job that a restart killed while it ran stays "active" until this time passes, and
 * while it does the mission's next request is not run; pg-boss waits 15 minutes by default, which a day of deploys
 * a few minutes apart never lets pass.
 */
const PROBABILITY_EXPIRE_SECONDS = 120;

/** One map at a time: the production database and server are small. */
const PROBABILITY_CONCURRENCY = 1;

/** A check that ran before its time passed is tried again, a few times, a few seconds apart. */
const RETRY = { retryLimit: 5, retryDelay: 5 } as const;

export interface JobHandlers {
  escalate?: (job: GpsLossJob) => Promise<GpsLossOutcome>;
  alertLostContact?: () => Promise<unknown>;
  refreshCoverage?: (polygonId: string) => Promise<void>;
  loadTerrain?: (missionId: string) => Promise<void>;
  refreshProbability?: (missionId: string) => Promise<unknown>;
}

export interface Jobs {
  scheduler: GpsLossScheduler;
  coverageScheduler: CoverageScheduler;
  terrainScheduler: TerrainScheduler;
  probabilityScheduler: ProbabilityScheduler;
  /**
   * Starts pg-boss on the database and begins running the jobs it is given: GPS-loss checks with `escalate`, and the
   * recurring scan with `alertLostContact`. A job that is not given is not queued.
   */
  start(handlers: JobHandlers, log: FastifyBaseLogger): Promise<void>;
  stop(): Promise<void>;
}

/**
 * Background jobs on Postgres with pg-boss (TECH_STACK.md), so a delayed check survives a restart and runs once even
 * with several API instances.
 */
export function createJobs(connectionString: string): Jobs {
  // The queue's own few connections: its queries are small, and each open one costs the database memory.
  const boss = new PgBoss({ connectionString, max: 3 });
  let started = false;
  return {
    scheduler: {
      async schedule(job, afterSeconds) {
        await boss.send(GPS_LOSS_QUEUE, job, {
          startAfter: afterSeconds,
          singletonKey: `${job.participationId}:${job.since}`,
          ...RETRY,
        });
      },
    },
    coverageScheduler: {
      async schedule(polygonId) {
        // One queued and one running job per polygon: a batch that arrives while one is queued is counted by it.
        await boss.send(
          COVERAGE_QUEUE,
          { polygonId },
          { startAfter: COVERAGE_DELAY_SECONDS, singletonKey: polygonId, ...RETRY },
        );
      },
    },
    terrainScheduler: {
      async schedule(missionId) {
        // One queued and one running job per mission: a change that arrives while one is queued is loaded by it.
        await boss.send(TERRAIN_QUEUE, { missionId }, { singletonKey: missionId, ...TERRAIN_JOB });
      },
    },
    probabilityScheduler: {
      async schedule(missionId) {
        // One queued and one running job per mission: a change that arrives while one runs queues the next.
        await boss.send(
          PROBABILITY_QUEUE,
          { missionId },
          {
            startAfter: PROBABILITY_DELAY_SECONDS,
            singletonKey: missionId,
            expireInSeconds: PROBABILITY_EXPIRE_SECONDS,
            ...RETRY,
          },
        );
      },
    },
    async start({ escalate, alertLostContact, refreshCoverage, loadTerrain, refreshProbability }, log) {
      boss.on('error', (err) => log.error({ err }, 'job queue error'));
      await boss.start();
      started = true;
      if (escalate) {
        await boss.createQueue(GPS_LOSS_QUEUE);
        await boss.work<GpsLossJob>(GPS_LOSS_QUEUE, async (jobs) => {
          for (const { data } of jobs) {
            // "early" throws so pg-boss runs the job again; any other outcome is final.
            if ((await escalate(data)) === 'early') throw new Error('GPS loss escalation ran before its time');
          }
        });
      }
      if (refreshCoverage) {
        await boss.createQueue(COVERAGE_QUEUE, { policy: 'stately' });
        await boss.work<{ polygonId: string }>(
          COVERAGE_QUEUE,
          { localConcurrency: COVERAGE_CONCURRENCY },
          async (jobs) => {
            for (const { data } of jobs) await refreshCoverage(data.polygonId);
          },
        );
      }
      if (loadTerrain) {
        await boss.createQueue(TERRAIN_QUEUE, { policy: 'stately' });
        await boss.work<{ missionId: string }>(
          TERRAIN_QUEUE,
          { localConcurrency: TERRAIN_CONCURRENCY },
          async (jobs) => {
            for (const { data } of jobs) await loadTerrain(data.missionId);
          },
        );
      }
      if (refreshProbability) {
        await boss.createQueue(PROBABILITY_QUEUE, { policy: 'stately' });
        await boss.work<{ missionId: string }>(
          PROBABILITY_QUEUE,
          { localConcurrency: PROBABILITY_CONCURRENCY },
          async (jobs) => {
            for (const { data } of jobs) await refreshProbability(data.missionId);
          },
        );
      }
      if (alertLostContact) {
        await boss.createQueue(LOST_CONTACT_QUEUE);
        await boss.schedule(LOST_CONTACT_QUEUE, LOST_CONTACT_CRON);
        await boss.work(LOST_CONTACT_QUEUE, async () => {
          await alertLostContact();
        });
      }
    },
    stop: async () => {
      if (started) await boss.stop({ graceful: true, timeout: 5000 });
    },
  };
}
