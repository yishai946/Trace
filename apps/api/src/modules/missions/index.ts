import { MAX_PHOTO_BYTES, PHOTO_TYPES } from '@trace/domain';
import {
  ApiError,
  CreateMissionBody,
  EndMissionLocatedBody,
  StopMissionBody,
  Mission,
  MissionList,
  MissionParams,
  UpdateMissionDetailsBody,
  UpdateRallyPointBody,
} from '@trace/schemas';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { commandersOnly, missionAccess } from '../../auth/auth.access';
import { actorOf } from '../../auth/auth.plugin';
import { forbidden, unsupportedPhoto } from '../../errors';
import { acceptPhotoBodies, photoUploadError } from '../photoUpload';
import type { ServiceDeps } from '../serviceDeps';
import { missionOverviewRoutes } from './missions.overviewRoute';
import { getMission, getMissionPhoto, listMissions } from './missions.read';
import { endMissionLocated } from './missions.endLocated';
import { stopMission } from './missions.stop';
import { updateMissionDetails } from './missions.details';
import { pauseMission, resumeMission } from './missions.pause';
import { createMission, setMissionPhoto, updateRallyPoint } from './missions.service';

export const missionRoutes: FastifyPluginAsyncZod<ServiceDeps> = async (app, deps) => {
  const { db } = deps;
  await app.register(missionOverviewRoutes, deps);
  acceptPhotoBodies(app);

  app.get(
    '/missions',
    {
      schema: {
        tags: ['missions'],
        summary: "List the user's missions, newest first",
        description: 'A commander gets the missions they created; a searcher gets the missions they take part in.',
        response: { 200: MissionList, 401: ApiError },
      },
    },
    (request) => listMissions(db, actorOf(request)),
  );

  app.post(
    '/missions',
    {
      schema: {
        tags: ['missions'],
        summary: 'Create a mission (UC-C02). It starts active, with a join code.',
        body: CreateMissionBody,
        response: { 201: Mission, 400: ApiError, 401: ApiError, 403: ApiError },
      },
      preHandler: commandersOnly,
    },
    // Nothing is published: nobody can have joined a mission that did not exist, so no one is listening for its events.
    async (request, reply) =>
      reply.status(201).send(await createMission(db, { ...request.body, commanderId: actorOf(request).userId })),
  );

  app.get(
    '/missions/:missionId',
    {
      schema: {
        tags: ['missions'],
        summary: 'Get a mission',
        params: MissionParams,
        response: { 200: Mission, 400: ApiError, 401: ApiError, 404: ApiError },
      },
      preHandler: missionAccess(db, 'member'),
    },
    (request) => getMission(db, request.params.missionId),
  );

  app.put(
    '/missions/:missionId/rally-point',
    {
      schema: {
        tags: ['missions'],
        summary: 'Change the rally point (UC-C05)',
        description:
          'Replaces the mission rally point and sends it at once to the searchers who are online (decision 92); ' +
          'the others get it with the mission when they reconnect. 409 MISSION_ENDED once the mission ended.',
        params: MissionParams,
        body: UpdateRallyPointBody,
        response: { 200: Mission, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => updateRallyPoint(deps, request.params.missionId, request.body.rallyPoint),
  );

  app.put(
    '/missions/:missionId/details',
    {
      schema: {
        tags: ['missions'],
        summary: 'Edit the mission and missing-person details (UC-C03)',
        description:
          'Replaces the mission name and the missing-person details; a field sent empty or null is cleared. ' +
          'Only the mission commander, while the mission is active or paused (decision 94): 409 MISSION_ENDED once ' +
          'it ended. Every member of the mission gets the new details at once; the others with the mission when they ' +
          'reconnect. With notifySearchers true the change is significant (decision 34): the active ' +
          'searchers of the mission get a push notification and the Timeline records mission.details_changed with the changed ' +
          'fields. Without it nothing is recorded or sent (decision 54). The behavioural profile (UC-C21) is part of ' +
          'the missing person: a changed profile is always recorded as mission.profile_changed, which starts the ' +
          'probability map calculation, and never pushed to the searchers.',
        params: MissionParams,
        body: UpdateMissionDetailsBody,
        response: { 200: Mission, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) =>
      updateMissionDetails(deps, {
        missionId: request.params.missionId,
        actor: actorOf(request),
        details: request.body,
      }),
  );

  app.post(
    '/missions/:missionId/end-located',
    {
      schema: {
        tags: ['missions'],
        summary: 'End the mission: the missing person was located (UC-C16)',
        description:
          'Only the mission commander, after verifying (decision 18), while the mission is active or paused. Needs the ' +
          'place and time the missing person was found; the note is optional (decision 97). The mission becomes ' +
          'ended_located and read-only (decision 52) and every open search task finishes. It is refused while a ' +
          'searcher has not ended their activity (decision 102). 409 MISSION_ENDED when the mission already ended, ' +
          '409 SEARCHERS_IN_FIELD (details.searchers: callsign and name) while searchers are in the field, 409 SOS_ACTIVE while an SOS is active.',
        params: MissionParams,
        body: EndMissionLocatedBody,
        response: { 200: Mission, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => {
      const commander = actorOf(request);
      if (commander.role !== 'commander') throw forbidden();
      return endMissionLocated(deps, { missionId: request.params.missionId, commander, located: request.body });
    },
  );

  app.post(
    '/missions/:missionId/stop',
    {
      schema: {
        tags: ['missions'],
        summary: 'End the mission: stop the search without locating the missing person (UC-C17)',
        description:
          'Only the mission commander, while the mission is active or paused. Needs a reason from the list; the note ' +
          'is optional (decision 96). The mission becomes ended_stopped and read-only (decision 52), every open ' +
          'search task finishes. It is refused while a searcher has not ended their activity (decision 102). 409 ' +
          'MISSION_ENDED when the mission already ended, 409 SEARCHERS_IN_FIELD while searchers are in the field, 409 SOS_ACTIVE while an SOS is active.',
        params: MissionParams,
        body: StopMissionBody,
        response: { 200: Mission, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
      },
      preHandler: missionAccess(db, 'commander'),
    },
    (request) => {
      const commander = actorOf(request);
      if (commander.role !== 'commander') throw forbidden();
      return stopMission(deps, { missionId: request.params.missionId, commander, stop: request.body });
    },
  );

  for (const [action, run, summary, description] of [
    [
      'pause',
      pauseMission,
      'Pause the search of the mission (UC-C15)',
      'Searching tasks pause, safety tracking goes on, no one new can join, and the searchers get a message to return ' +
        'to the Rally Point. An already paused mission is returned as it is.',
    ],
    [
      'resume',
      resumeMission,
      'Resume a paused mission (UC-C15)',
      'Assignments stay and every paused task is back at Ready: each searcher starts the search again. The searchers ' +
        'get a message. An already active mission is returned as it is.',
    ],
  ] as const) {
    app.post(
      `/missions/:missionId/${action}`,
      {
        schema: {
          tags: ['missions'],
          summary,
          description: `${description} 409 MISSION_ENDED once the mission ended.`,
          params: MissionParams,
          response: { 200: Mission, 400: ApiError, 401: ApiError, 403: ApiError, 404: ApiError, 409: ApiError },
        },
        preHandler: missionAccess(db, 'commander'),
      },
      (request) => run(deps, { missionId: request.params.missionId, commander: actorOf(request) }),
    );
  }

  app.put(
    '/missions/:missionId/photo',
    {
      schema: {
        tags: ['missions'],
        summary: "Set or replace the missing person's photo (UC-C02, UC-C03)",
        description:
          `The body is the image itself: JPEG, PNG or WebP, at most ${MAX_PHOTO_BYTES / 1024 / 1024} MB.` +
          ' Every member of the mission gets the new photo address at once.',
        params: MissionParams,
        consumes: [...PHOTO_TYPES],
        response: {
          200: Mission,
          400: ApiError,
          401: ApiError,
          403: ApiError,
          404: ApiError,
          409: ApiError,
          413: ApiError,
          415: ApiError,
        },
      },
      // onRequest, not preHandler: refuse outsiders before the server reads up to 5 MB of body.
      onRequest: missionAccess(db, 'commander'),
      errorHandler: (error) => {
        throw photoUploadError(error);
      },
    },
    async (request) => {
      const body: unknown = request.body;
      if (!Buffer.isBuffer(body)) throw unsupportedPhoto('Send the photo as an image');
      return setMissionPhoto(deps, request.params.missionId, body);
    },
  );

  app.get(
    '/missions/:missionId/photo',
    {
      schema: {
        tags: ['missions'],
        summary: "Get the missing person's photo",
        description: 'Commanders and searchers in the mission see the photo (UC-F04). 404 when there is none.',
        params: MissionParams,
        querystring: z.object({ v: z.string().optional().describe("The photo's version, from photoUrl") }),
        produces: [...PHOTO_TYPES],
      },
      preHandler: missionAccess(db, 'member'),
    },
    async (request, reply) => {
      const photo = await getMissionPhoto(deps, request.params.missionId);
      // A URL with the current version (`?v=`, from photoUrl) never changes, so the browser may keep it.
      // Any other URL may point at a newer photo next time. Only the signed-in user's browser may cache either.
      const current = request.query.v === String(photo.updatedAt.getTime());
      return reply
        .header('content-type', photo.contentType)
        .header('x-content-type-options', 'nosniff')
        .header('cache-control', current ? 'private, max-age=31536000, immutable' : 'private, no-cache')
        .send(photo.data);
    },
  );
};
