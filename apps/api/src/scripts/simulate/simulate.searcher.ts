import { request } from '@trace/api-client';
import type { LngLat } from '@trace/geo';
import {
  JoinedMission,
  MissionPolygonList,
  OwnMessageList,
  OwnParticipation,
  PhoneSignIn,
  type CreateReportBody,
  type CreateSightingBody,
  type CreateSosBody,
  type TrackPointInput,
} from '@trace/schemas';
import { desc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { Db } from '../../db';
import { verifications } from '../../db/schema';

type Method = 'GET' | 'POST' | 'PUT';

const TIMEOUT_MS = 15_000;
/** A 1×1 PNG, the photo of every simulated report. */
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/** The code the API saved for the phone, as "code:attempts". Only reachable because the database is local. */
async function readCode(db: Db, phone: string): Promise<string> {
  const [row] = await db
    .select({ value: verifications.value })
    .from(verifications)
    .where(eq(verifications.identifier, phone))
    .orderBy(desc(verifications.createdAt))
    .limit(1);
  const code = row?.value.split(':')[0];
  if (!code)
    throw new Error(
      `No sign-in code was saved for ${phone}: is the API running against this local database (same .env)?`,
    );
  return code;
}

/** Signs in by phone the way Field does and returns a client that sends what Field sends. */
export async function signIn(code: Db | string, api: string, phone: string, name: string) {
  let token = '';
  /** One API call; `schema` validates the answer, without it the answer is ignored. Errors name the searcher. */
  const send = async <S extends z.ZodType>(method: Method, path: string, body?: unknown, schema?: S) => {
    const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    try {
      return await request(`${api}/api${path}`, {
        method,
        headers,
        schema,
        timeoutMs: TIMEOUT_MS,
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
    } catch (error) {
      throw new Error(`${name} ${method} ${path}: ${String(error)}`, { cause: error });
    }
  };
  const read = async <S extends z.ZodType>(method: Method, path: string, schema: S, body?: unknown) => {
    const answer = await send(method, path, body, schema);
    if (answer === undefined) throw new Error(`${name} ${method} ${path}: empty answer`);
    return answer;
  };
  const call = async (method: Method, path: string, body?: unknown) => {
    await send(method, path, body);
  };

  await call('POST', '/auth/phone-number/send-otp', { phoneNumber: phone });
  const session = await read('POST', '/auth/phone-number/verify', PhoneSignIn, {
    phoneNumber: phone,
    code: typeof code === 'string' ? code : await readCode(code, phone),
  });
  token = session.token;
  await call('PUT', '/searchers/me', { name });

  let mission = '';
  const own = (path: string) => `/missions/${mission}${path}`;
  return {
    name,
    async join(code: string) {
      const joined = await read('POST', `/join/${code}`, JoinedMission);
      mission = joined.mission.id;
    },
    participation: () => read('GET', own('/participation'), OwnParticipation),
    polygons: () => read('GET', own('/polygons'), MissionPolygonList),
    search: (action: 'start' | 'finish') => call('POST', own(`/participation/search/${action}`)),
    finishActivity: () => call('POST', own('/participation/finish-activity')),
    track: (points: TrackPointInput[]) => call('POST', own('/track-points'), { points }),
    gps: (available: boolean) => call('PUT', own('/participation/gps'), { available }),
    battery: (level: number) =>
      call('PUT', own('/participation/battery'), { level, measuredAt: new Date().toISOString() }),
    sos: (body: CreateSosBody) => call('POST', own('/sos'), body),
    async report(position: LngLat) {
      const body: CreateReportBody = {
        id: randomUUID(),
        type: 'general',
        text: `דיווח מדומה מ${name}`,
        position: { type: 'Point', coordinates: position },
        reportedAt: new Date().toISOString(),
      };
      await call('POST', own('/reports'), body);
      await request(`${api}/api${own(`/reports/${body.id}/photo`)}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'image/png' },
        body: PHOTO,
        timeoutMs: TIMEOUT_MS,
      });
    },
    sighting(position: LngLat) {
      const body: CreateSightingBody = {
        id: randomUUID(),
        position: { type: 'Point', coordinates: position },
        observedAt: new Date().toISOString(),
        source: 'self',
        description: `תצפית מדומה מ${name}`,
      };
      return call('POST', own('/sightings'), body);
    },
    /** Reports every waiting message as delivered and read, and acknowledges the critical ones. */
    async answerMessages() {
      const messages = await read('GET', own('/participation/messages'), OwnMessageList);
      for (const message of messages) {
        const last = message.requiresAcknowledgement ? 'acknowledged' : 'read';
        if (message.status === last) continue;
        await call('PUT', own(`/participation/messages/${message.id}/receipt`), { receipt: last });
      }
    },
  };
}

export type SimulatedSearcher = Awaited<ReturnType<typeof signIn>>;
