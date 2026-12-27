import { request } from '@trace/api-client';
import { Mission, MissionPolygon } from '@trace/schemas';
import { z } from 'zod';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const TIMEOUT_MS = 20_000;

/**
 * Signs in as a commander by email and returns a client for what Command sends. Errors name the call. `origin` is the Command address the API trusts (WEB_ORIGIN): Better Auth refuses a
 * sign-in without it.
 */
async function signIn(api: string, origin: string, email: string, password: string, who: string) {
  // The signed token Bearer auth needs is in this header; the body holds the bare one.
  const response = await fetch(`${api}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const token = response.headers.get('set-auth-token');
  if (!response.ok || !token)
    throw new Error(`${who} sign-in failed (${response.status}): check the email and password`);
  const { user } = SignInUser.parse(await response.json());
  return { token, userId: user.id };
}

const SignInUser = z.object({ user: z.object({ id: z.string() }) });

/**
 * A mission is opened by an admin for the commander (decision 118). `admin` is the admin account's email and password;
 * without it `createMission` fails with a message that says so.
 */
export async function signInCommander(
  api: string,
  origin: string,
  email: string,
  password: string,
  admin?: { email: string; password: string },
) {
  const { token, userId } = await signIn(api, origin, email, password, 'Commander');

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
    createMission: async (body: object) => {
      if (!admin)
        throw new Error(
          'Opening a mission takes an admin: set ADMIN_EMAIL and ADMIN_PASSWORD (pnpm --filter @trace/api auth:create-admin)',
        );
      const { token: adminToken } = await signIn(api, origin, admin.email, admin.password, 'Admin');
      const created = await request(`${api}/api/admin/missions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${adminToken}`, 'content-type': 'application/json' },
        schema: z.object({ id: z.string() }),
        timeoutMs: TIMEOUT_MS,
        body: JSON.stringify({ ...body, commanderId: userId }),
      });
      if (!created) throw new Error('POST /admin/missions: empty answer');
      return read(`/missions/${created.id}`, Mission);
    },
    createPolygon: (missionId: string, body: unknown) =>
      write('POST', `/missions/${missionId}/polygons`, body, MissionPolygon),
    updatePolygon: (missionId: string, polygonId: string, body: unknown) =>
      write('PATCH', `/missions/${missionId}/polygons/${polygonId}`, body, MissionPolygon),
  };
}

export type CommanderClient = Awaited<ReturnType<typeof signInCommander>>;
