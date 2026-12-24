import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROFILE_STREAM, profileSender } from '.';
import type { OutboxItem } from '../../outbox';
import { useSession } from '../../state/session';

const saved = {
  fitness: 'high',
  experience: null,
  skills: ['drone'],
  equipment: [],
  organization: null,
  links: [],
  note: null,
  updatedAt: '2026-10-03T13:00:00.000Z',
};
const item = (payload: unknown, n = 1): OutboxItem => ({
  id: `0192f3a0-7b2e-7c3a-9d41-5e6f7a8b9c0${n}`,
  kind: 'profile',
  missionId: PROFILE_STREAM,
  payload,
  createdAt: n,
});
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const URL = 'https://api.test/api/searchers/me/profile';

beforeEach(() => useSession.setState({ ...useSession.getInitialState(), token: 't1' }));
afterEach(() => vi.unstubAllGlobals());

describe('profileSender', () => {
  it('sends only the newest change: each one holds the whole profile', async () => {
    const fetch = vi.fn(async () => json(200, saved));
    vi.stubGlobal('fetch', fetch);
    const older = item({ action: 'save', profile: { fitness: 'low' } }, 1);
    const newer = item({ action: 'save', profile: { fitness: 'high', skills: ['drone'] } }, 2);

    await expect(profileSender.send(PROFILE_STREAM, [older, newer])).resolves.toBe('sent');
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(
      URL,
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ ...saved, updatedAt: undefined, fitness: 'high', skills: ['drone'] }),
      }),
    );
  });

  it('deletes the profile when the newest change is a deletion', async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const items = [item({ action: 'save', profile: { fitness: 'low' } }, 1), item({ action: 'delete' }, 2)];
    await expect(profileSender.send(PROFILE_STREAM, items)).resolves.toBe('sent');
    expect(fetch).toHaveBeenCalledWith(URL, expect.objectContaining({ method: 'DELETE' }));
  });

  it('keeps the change when there is no connection, a server error or no session', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('Network request failed'))),
    );
    await expect(profileSender.send(PROFILE_STREAM, [item({ action: 'delete' })])).rejects.toThrow();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(503, { error: { code: 'INTERNAL_ERROR', message: 'x' } })),
    );
    await expect(profileSender.send(PROFILE_STREAM, [item({ action: 'delete' })])).rejects.toThrow();
    useSession.setState({ token: null });
    await expect(profileSender.send(PROFILE_STREAM, [item({ action: 'delete' })])).rejects.toThrow();
  });

  it('drops a change the server will never take, or one it cannot read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(400, { error: { code: 'VALIDATION_ERROR', message: 'x' } })),
    );
    await expect(profileSender.send(PROFILE_STREAM, [item({ action: 'save', profile: {} })])).resolves.toBe(
      'drop-batch',
    );
    await expect(profileSender.send(PROFILE_STREAM, [item({ action: 'unknown' })])).resolves.toBe('drop-batch');
    await expect(
      profileSender.send(PROFILE_STREAM, [item({ action: 'save', profile: { links: ['http://x.org'] } })]),
    ).resolves.toBe('drop-batch');
  });
});
