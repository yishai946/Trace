import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify from 'fastify';
import {
  jsonSchemaTransform,
  jsonSchemaTransformObject,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { createAuth, type OtpSender } from '../auth';
import { authRoutes, requireSignIn } from '../auth/auth.plugin';
import { adminRoutes } from '../modules/admin';
import type { Db } from '../db';
import type { FastifyBaseLogger } from 'fastify';
import type { Env } from '../env';
import { registerErrorHandlers } from '../errors';
import { serverLogOptions, type LogStream } from '../logging';
import { commanderRoutes } from '../modules/commanders';
import { seenRoutes } from '../modules/seen';
import { healthRoutes } from '../modules/health/routes';
import { mapRoutes } from '../modules/map/routes';
import { createExpoPushSender } from '../modules/notifications/expoPushSender';
import { notificationRoutes } from '../modules/notifications';
import { createPushNotifier } from '../modules/notifications/notifications.service';
import { classifierFromEnv } from '../modules/profileQuestionnaire/decision2';
import { profileQuestionnaireRoutes } from '../modules/profileQuestionnaire';
import type { CategoryClassifier } from '../modules/profileQuestionnaire/classifier';
import type { PushSender } from '../modules/notifications/pushSender';
import { missionRoutes } from '../modules/missions';
import type { GpsLossScheduler } from '../modules/gpsLoss';
import type { CoverageScheduler } from '../modules/polygons/polygons.coverage';
import { participantRoutes } from '../modules/participants';
import { areaSplitRoutes } from '../modules/areaSplit';
import { chooserFromEnv, type AreaNameChooser } from '../modules/areaNames/areaNames.choose';
import { describerFromEnv, type AreaDescriber } from '../modules/areaSplit/areaSplit.describe';
import { polygonRoutes } from '../modules/polygons';
import { messageRoutes } from '../modules/messages';
import { reportRoutes } from '../modules/reports';
import { terrainRoutes } from '../modules/terrain/terrain.routes';
import type { TerrainScheduler } from '../modules/terrain/terrain.scheduler';
import type { TerrainSources } from '../modules/terrain/terrain.onDemand';
import { sightingRoutes } from '../modules/sightings';
import { sosRoutes } from '../modules/sos';
import { scanRouteRoutes } from '../modules/scanRoutes';
import { probabilityRoutes, type ProbabilityScheduler } from '../modules/probability';
import { searcherRoutes } from '../modules/searchers';
import { timelineRoutes } from '../modules/timeline';
import { historyRoutes } from '../modules/history';
import { startConnectivityMonitor } from '../modules/timeline/timeline.connectivity';
import { trackingRoutes } from '../modules/tracking';
import type { ServiceDeps } from '../modules/serviceDeps';
import { createRealtime } from '../realtime';
import { createPhotoStorage, type PhotoStorage } from '../storage';
import { VERSION } from '../version';
import { fixTestPhoneCode } from '../auth/testPhones';

/** One year, with subdomains. No `preload`: that is a commitment on a shared `*.up.railway.app` domain we do not own. */
const HSTS_VALUE = 'max-age=31536000; includeSubDomains';

interface AppOptions {
  env: Env;
  db: Db;
  /** Sends searchers their sign-in code. Defaults to writing it to the log outside production. */
  sendOtp?: OtpSender;
  /** How often open realtime connections recheck their session. Tests shorten it. */
  realtimeRevalidateMs?: number;
  /** Sends push notifications. Defaults to Expo Push; tests pass a fake. */
  pushSender?: PushSender;
  /** Where log lines go instead of stdout. Tests pass one to read them. */
  logStream?: LogStream;
  /** How often to record searchers going Offline or coming back (UC-C10). Off when omitted, so tests run the check themselves. */
  connectivityCheckMs?: number;
  /** Where photos are kept. Defaults to the Railway Bucket from the environment, or memory when it is not set. */
  photoStorage?: PhotoStorage;
  /** Queues the delayed GPS-loss escalation (UC-S04). Without one, or without the configured time, nothing escalates. */
  gpsLossScheduler?: GpsLossScheduler;
  /** Recalculates Coverage in the background; without it the recalculation runs right after the upload. */
  coverageScheduler?: CoverageScheduler;
  /** Loads the terrain of a mission's area in the background; without it nothing is loaded. */
  terrainScheduler?: TerrainScheduler;
  terrainSources?: TerrainSources;
  /** Calculates probability maps in the background; without it the calculation runs right away. */
  probabilityScheduler?: ProbabilityScheduler;
  /** Reads a case description into a suggested profile. Defaults to Gemini when `GEMINI_API_KEY` is set; tests pass a fake. */
  /** Decides the category from the questionnaire. Defaults to Gemini Decision 2 when `GEMINI_API_KEY` is set; tests pass a fake. */
  categoryClassifier?: CategoryClassifier;
  /** Words the areas of the smart split. Defaults to Gemini when `GEMINI_API_KEY` is set; tests pass a fake. */
  areaDescriber?: AreaDescriber;
  areaNameChooser?: AreaNameChooser;
}

/** A log line while test phones are on, so a production run with them is easy to spot. */
function warnOfTestPhones(log: FastifyBaseLogger, env: Env) {
  if (env.TEST_PHONES.length > 0) {
    log.warn({ phones: env.TEST_PHONES.length }, 'Test phones are on: they sign in with a fixed code (TEST_PHONES)');
  }
}

/** Builds the app without listening, so tests can call it with `app.inject`. */
export async function buildApp({
  env,
  db,
  sendOtp,
  realtimeRevalidateMs,
  pushSender,
  logStream,
  connectivityCheckMs,
  photoStorage,
  gpsLossScheduler,
  coverageScheduler,
  terrainScheduler,
  terrainSources,
  probabilityScheduler,
  categoryClassifier,
  areaDescriber,
  areaNameChooser,
}: AppOptions) {
  const app = Fastify({
    ...serverLogOptions(env, logStream),
    trustProxy: env.TRUST_PROXY,
  }).withTypeProvider<ZodTypeProvider>();
  const deliverOtp: OtpSender =
    sendOtp ??
    (async ({ phoneNumber, code }) => {
      // The SMS provider is still an open decision (TECH_STACK.md), so production cannot send codes yet.
      if (env.NODE_ENV === 'production') throw new Error('No SMS provider is configured to send sign-in codes');
      // Only the last digits, so the log holds no phone number; enough to tell two test phones apart.
      app.log.info({ phoneEnding: phoneNumber.slice(-4), code }, 'Sign-in code (development only, not sent by SMS)');
    });
  warnOfTestPhones(app.log, env);
  const auth = createAuth({
    env,
    db,
    log: app.log,
    sendOtp: async (message) => {
      // A test phone gets the fixed code and no SMS (TEST_PHONES), in every environment.
      if (await fixTestPhoneCode(db, env, message.phoneNumber)) return;
      await deliverOtp(message);
    },
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandlers(app);
  // The id in every log line (`reqId`) and Sentry tag (`request_id`), so a client or a report leads to its logs.
  app.addHook('onSend', async (request, reply) => {
    reply.header('x-request-id', request.id);
    // Browsers keep to https for this host (#900), so Command never talks to the API in the clear, even after a typed http link.
    if (env.NODE_ENV === 'production') reply.header('strict-transport-security', HSTS_VALUE);
  });
  const realtime = createRealtime({ app, auth, db, env, revalidateMs: realtimeRevalidateMs });

  const push = createPushNotifier({
    db,
    sender: pushSender ?? createExpoPushSender({ accessToken: env.EXPO_ACCESS_TOKEN }),
    log: app.log,
  });

  const deps: ServiceDeps = {
    db,
    realtime,
    push,
    photos: photoStorage ?? createPhotoStorage(env),
    log: app.log,
    outOfPolygonToleranceMeters: env.OUT_OF_POLYGON_TOLERANCE_METERS,
    gpsLoss:
      env.GPS_LOST_ESCALATION_SECONDS && gpsLossScheduler
        ? { afterSeconds: env.GPS_LOST_ESCALATION_SECONDS, scheduler: gpsLossScheduler }
        : undefined,
    coverageScheduler,
    terrainScheduler,
    terrainSources,
    probabilityScheduler,
    categoryClassifier: categoryClassifier ?? classifierFromEnv(env),
    areaNameChooser: areaNameChooser ?? chooserFromEnv(env, (message) => app.log.warn(message)),
    areaDescriber: areaDescriber ?? describerFromEnv(env, (message) => app.log.warn(message)),
    lostContact: env.LOST_CONTACT_AFTER_SECONDS ? { afterSeconds: env.LOST_CONTACT_AFTER_SECONDS } : undefined,
  };
  if (connectivityCheckMs) {
    const stop = startConnectivityMonitor(deps, connectivityCheckMs);
    app.addHook('onClose', async () => stop());
  }

  await app.register(cors, {
    origin: env.WEB_ORIGIN,
    credentials: true,
    // The web build reads how long to wait after a 429.
    exposedHeaders: ['Retry-After'],
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });
  await app.register(swagger, {
    openapi: { info: { title: 'TRACE API', version: VERSION } },
    transform: jsonSchemaTransform,
    transformObject: jsonSchemaTransformObject,
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  // Each domain module (missions, polygons, searchers, ...) registers under /api, behind sign-in.
  await app.register(
    async (api) => {
      await api.register(healthRoutes, { version: VERSION });
      await api.register(mapRoutes);
      await api.register(authRoutes, { auth });
      await api.register(adminRoutes, { auth, deps });
      await api.register(async (signedIn) => {
        requireSignIn(signedIn, { auth, db });
        await signedIn.register(missionRoutes, deps);
        await signedIn.register(polygonRoutes, deps);
        await signedIn.register(profileQuestionnaireRoutes, deps);
        await signedIn.register(terrainRoutes, deps);
        await signedIn.register(sightingRoutes, deps);
        await signedIn.register(messageRoutes, deps);
        await signedIn.register(sosRoutes, deps);
        await signedIn.register(participantRoutes, deps);
        await signedIn.register(scanRouteRoutes, deps);
        await signedIn.register(probabilityRoutes, deps);
        await signedIn.register(areaSplitRoutes, deps);
        await signedIn.register(trackingRoutes, deps);
        await signedIn.register(reportRoutes, deps);
        await signedIn.register(searcherRoutes, deps);
        await signedIn.register(notificationRoutes, { db });
        await signedIn.register(commanderRoutes, { db });
        await signedIn.register(seenRoutes, { db });
        await signedIn.register(timelineRoutes, { db });
        await signedIn.register(historyRoutes, { db });
      });
    },
    { prefix: '/api' },
  );

  return { app, auth, realtime, push, deps };
}
