import { request } from '@trace/api-client';
import { Mission, MissionPolygon } from '@trace/schemas';
import type { z } from 'zod';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const TIMEOUT_MS = 20_000;

/** Signs in as a commander by email and returns a client for what Command sends. Errors name the call. */
/** `origin` is the Command address the API trusts (WEB_ORIGIN): Better Auth refuses a sign-in without it. */
export async function signInCommander(api: string, origin: string, email: string, password: string) {
  // The signed token Bearer auth needs is in this header; the body holds the bare one.
  const signIn = await fetch(`${api}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const token = signIn.headers.get('set-auth-token');
  if (!signIn.ok || !token)
    throw new Error(`Commander sign-in failed (${signIn.status}): check the email and password`);

  const send = async <S extends z.ZodType>(method: Method, path: string, body?: unknown, schema?: S) => {
    const headers: Record<string, string> = { authorization: `Bearer ${token}` };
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
      throw new Error(`${method} ${path}: ${String(error)}`, { cause: error });
    }
  };
  const read = async <S extends z.ZodType>(path: string, schema: S) => {
    const answer = await send('GET', path, undefined, schema);
    if (answer === undefined) throw new Error(`GET ${path}: empty answer`);
    return answer;
  };
  const write = async <S extends z.ZodType>(method: Method, path: string, body: unknown, schema: S) => {
    const answer = await send(method, path, body, schema);
    if (answer === undefined) throw new Error(`${method} ${path}: empty answer`);
    return answer;
  };

  return {
    read,
    call: async (method: Method, path: string, body?: unknown) => {
      await send(method, path, body);
    },
    createMission: (body: unknown) => write('POST', '/missions', body, Mission),
    createPolygon: (missionId: string, body: unknown) =>
      write('POST', `/missions/${missionId}/polygons`, body, MissionPolygon),
    updatePolygon: (missionId: string, polygonId: string, body: unknown) =>
      write('PATCH', `/missions/${missionId}/polygons/${polygonId}`, body, MissionPolygon),
  };
}

export type CommanderClient = Awaited<ReturnType<typeof signInCommander>>;
