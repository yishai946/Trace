import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileScreen } from '.';
import { pendingOf } from '../../outbox';
import { PROFILE_STREAM } from '../../profile/sender';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';
import { syncOutbox } from '../../tracking';

// The real outbox send runs; only the GPS task module, which needs the native runtime, is replaced.
vi.mock('expo-task-manager', () => ({ defineTask: vi.fn() }));
vi.mock('expo-location', () => ({ Accuracy: { High: 4 } }));

const json = (status: number, body: unknown) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const empty = {
  fitness: null,
  experience: null,
  skills: [],
  equipment: [],
  organization: null,
  links: [],
  note: null,
  updatedAt: null,
};

/** The server: the profile it has, whether it can be reached, and the requests it got. */
const server = {
  profile: empty as Record<string, unknown>,
  online: true,
  requests: [] as { method: string; body: unknown }[],
};

beforeEach(() => {
  server.profile = { ...empty };
  server.online = true;
  server.requests = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (!server.online) throw new TypeError('Network request failed');
      if (!url.endsWith('/searchers/me/profile')) return json(404, { error: { code: 'NOT_FOUND', message: 'x' } });
      const method = init?.method ?? 'GET';
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      if (method !== 'GET') server.requests.push({ method, body });
      if (method === 'PUT') server.profile = { ...body, updatedAt: '2026-10-03T13:00:00.000Z' };
      if (method === 'DELETE') {
        server.profile = { ...empty };
        return new Response(null, { status: 204 });
      }
      return json(200, server.profile);
    }),
  );
  useSession.setState({ ...useSession.getInitialState(), restored: true, token: 'tok' });
});
afterEach(() => vi.unstubAllGlobals());

const back = vi.fn();
const show = () => render(<ProfileScreen onBack={back} />, { wrapper: TestProviders });
const waiting = () => pendingOf('profile', PROFILE_STREAM);

describe('ProfileScreen (UC-F18)', () => {
  it('shows what the server has, with nothing required', async () => {
    server.profile = {
      ...empty,
      fitness: 'medium',
      skills: ['drone'],
      organization: 'יחידה',
      updatedAt: '2026-10-03T13:00:00.000Z',
    };
    show();
    expect(await screen.findByRole('radio', { name: 'בינוני' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'רחפן' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'ניווט' })).not.toBeChecked();
    expect(screen.getByLabelText('ארגון / יחידה')).toHaveValue('יחידה');
  });

  it('saves each change at once and sends the whole profile', async () => {
    show();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'ניווט' }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'ניווט' })).toBeChecked());
    await waitFor(() => expect(server.requests).toHaveLength(1));
    expect(server.requests[0]).toEqual({
      method: 'PUT',
      body: expect.objectContaining({ skills: ['navigation'], fitness: null }),
    });
    await waitFor(async () => expect(await waiting()).toHaveLength(0));

    fireEvent.click(screen.getByRole('radio', { name: 'ביחידת חילוץ' }));
    await waitFor(() => expect(server.requests).toHaveLength(2));
    expect(server.requests[1]?.body).toMatchObject({ skills: ['navigation'], experience: 'rescue_unit' });
  });

  it('keeps a change made without reception and sends it when the connection returns', async () => {
    show();
    await screen.findByRole('checkbox', { name: 'פנס' });
    server.online = false;
    fireEvent.click(screen.getByRole('checkbox', { name: 'פנס' }));
    await waitFor(async () => expect(await waiting()).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'פנס' })).toBeChecked());

    server.online = true;
    await syncOutbox();
    expect(await waiting()).toHaveLength(0);
    expect(server.profile).toMatchObject({ equipment: ['flashlight'] });
  });

  it('saves a text when the field is left, and refuses a link that is not https', async () => {
    show();
    const organization = await screen.findByLabelText('ארגון / יחידה');
    fireEvent.change(organization, { target: { value: '  כיתת כוננות  ' } });
    fireEvent.blur(organization);
    await waitFor(() => expect(server.requests.at(-1)?.body).toMatchObject({ organization: 'כיתת כוננות' }));

    const link = screen.getByLabelText('קישור 1');
    fireEvent.change(link, { target: { value: 'http://example.org' } });
    fireEvent.blur(link);
    expect(await screen.findByText('קישור לא תקין: כתובת מלאה שמתחילה ב-https://')).toBeTruthy();
    fireEvent.change(link, { target: { value: 'https://example.org' } });
    fireEvent.blur(link);
    await waitFor(() => expect(server.requests.at(-1)?.body).toMatchObject({ links: ['https://example.org'] }));
    expect(screen.queryByText('קישור לא תקין: כתובת מלאה שמתחילה ב-https://')).toBeNull();
  });

  it('deletes every field after asking once more', async () => {
    server.profile = { ...empty, fitness: 'high', note: 'הערה', updatedAt: '2026-10-03T13:00:00.000Z' };
    show();
    expect(await screen.findByLabelText('הערה')).toHaveValue('הערה');
    fireEvent.click(screen.getByRole('button', { name: 'מחק את הפרופיל' }));
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(server.requests).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'מחק את הפרופיל' }));
    fireEvent.click(screen.getByRole('button', { name: 'מחק' }));
    await waitFor(() => expect(server.requests).toEqual([{ method: 'DELETE', body: undefined }]));
    const fitness = within(screen.getByRole('radiogroup', { name: 'כושר גופני' }));
    await waitFor(() => expect(fitness.getByRole('radio', { name: 'לא צוין' })).toBeChecked());
    expect(screen.getByLabelText('הערה')).toHaveValue('');
  });

  it('saves a text a moment after the last letter, without leaving the field', async () => {
    show();
    fireEvent.change(await screen.findByLabelText('הערה'), { target: { value: 'מכיר את השטח' } });
    await waitFor(() => expect(server.requests.at(-1)?.body).toMatchObject({ note: 'מכיר את השטח' }));
  });

  it('offers no form while the profile cannot be known, so nothing overwrites it', async () => {
    server.online = false;
    show();
    expect(await screen.findByText('אין חיבור, ולכן הפרופיל לא נטען. אפשר לנסות שוב כשתהיה קליטה.')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    server.online = true;
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(await screen.findByRole('checkbox', { name: 'ניווט' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'מחק את הפרופיל' })).toBeNull();
  });

  it('keeps a saved link while its field holds an invalid one', async () => {
    server.profile = { ...empty, links: ['https://example.org'], updatedAt: '2026-10-03T13:00:00.000Z' };
    show();
    const link = await screen.findByLabelText('קישור 1');
    fireEvent.change(link, { target: { value: 'http://example.org' } });
    fireEvent.blur(link);
    expect(await screen.findByText('קישור לא תקין: כתובת מלאה שמתחילה ב-https://')).toBeTruthy();
    const note = screen.getByLabelText('הערה');
    fireEvent.change(note, { target: { value: 'הערה' } });
    fireEvent.blur(note);
    await waitFor(() => expect(server.requests.at(-1)?.body).toMatchObject({ note: 'הערה' }));
    expect(server.requests.every((request) => JSON.stringify(request.body).includes('https://example.org'))).toBe(true);
  });

  it('does not save a draft back over a deletion', async () => {
    server.profile = { ...empty, fitness: 'high', updatedAt: '2026-10-03T13:00:00.000Z' };
    show();
    fireEvent.change(await screen.findByLabelText('הערה'), { target: { value: 'טיוטה' } });
    fireEvent.click(screen.getByRole('button', { name: 'מחק את הפרופיל' }));
    fireEvent.click(screen.getByRole('button', { name: 'מחק' }));
    await waitFor(() => expect(server.requests.at(-1)?.method).toBe('DELETE'));
    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(server.requests.map((request) => request.method)).toEqual(['DELETE']);
    expect(server.profile).toMatchObject({ fitness: null, note: null });
  });

  it('shows one link field, adds up to three, and shows every saved link', async () => {
    show();
    await screen.findByLabelText('קישור 1');
    expect(screen.queryByLabelText('קישור 2')).toBeNull();
    const more = () => screen.getByRole('button', { name: 'עוד קישור, עד 3' });
    fireEvent.click(more());
    fireEvent.click(more());
    expect(screen.getByLabelText('קישור 3')).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'עוד קישור, עד 3' })).toBeNull();
  });

  it('opens with a field for each saved link', async () => {
    server.profile = { ...empty, links: ['https://a.org', 'https://b.org'], updatedAt: '2026-10-03T13:00:00.000Z' };
    show();
    expect(await screen.findByLabelText('קישור 2')).toHaveValue('https://b.org');
    expect(screen.queryByLabelText('קישור 3')).toBeNull();
  });

  it('goes back from the top bar', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'חזרה' }));
    expect(back).toHaveBeenCalled();
  });

  it('clears a rating with "לא צוין"', async () => {
    server.profile = { ...empty, fitness: 'high', updatedAt: '2026-10-03T13:00:00.000Z' };
    show();
    const fitness = within(await screen.findByRole('radiogroup', { name: 'כושר גופני' }));
    fireEvent.click(fitness.getByRole('radio', { name: 'לא צוין' }));
    await waitFor(() => expect(server.requests.at(-1)?.body).toMatchObject({ fitness: null }));
  });
});
