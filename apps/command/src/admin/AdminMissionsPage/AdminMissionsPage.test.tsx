import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminMissionsPage } from '.';

const item = (patch: object) => ({
  id: 'm1',
  name: 'מסע 0412',
  status: 'active',
  outcome: null,
  commander: { id: 'c1', name: 'רונית לוי' },
  createdAt: '2026-12-01T10:00:00.000Z',
  endedAt: null,
  searcherCount: 12,
  coverage: 58,
  lastKnownPoint: {
    position: { type: 'Point', coordinates: [35.137, 31.769] },
    observedAt: '2026-12-01T09:00:00.000Z',
  },
  ...patch,
});

function show(answer: (url: string, init?: RequestInit) => Response) {
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => answer(String(url), init));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const page = (online: boolean) => (
    <QueryClientProvider client={client}>
      <AdminMissionsPage canCreate={online} onNew={() => {}} />
    </QueryClientProvider>
  );
  const { rerender } = render(page(true));
  return Object.assign(fetch, { goOffline: () => rerender(page(false)) });
}

const commanders = [
  { id: '0b8f9c52-9f0e-4b7a-9d57-6f8f2a1c0001', name: 'רונית לוי', email: 'ronit@trace.test', activeMissions: 1 },
  { id: '0b8f9c52-9f0e-4b7a-9d57-6f8f2a1c0002', name: 'דוד כהן', email: 'david@trace.test', activeMissions: 0 },
];

/** A server with the two commanders and one mission of the first of them, which answers a replacement with `replaced`. */
function serve(missionPatch: object = {}, replaced: () => Response = () => Response.json(ref)) {
  const mission = item({ commander: { id: commanders[0]!.id, name: commanders[0]!.name }, ...missionPatch });
  let ended = false;
  return show((url, init) => {
    if (url.endsWith('/admin/commanders')) return Response.json(commanders);
    if (init?.method === 'PUT') {
      const answer = replaced();
      // As the real server: after it refuses because the mission ended, the list shows it ended.
      ended = answer.status === 409;
      return answer;
    }
    const items = [ended ? { ...mission, status: 'ended_stopped', outcome: 'stopped' } : mission];
    return Response.json({ total: 1, items });
  });
}

const ref = { id: 'm1', name: 'מסע 0412', status: 'active', joinCode: 'ABC123', commanderId: commanders[1]!.id };

const openReplacement = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'החלפת מנהל: מסע 0412' }));
  return screen.findByRole('dialog', { name: 'החלפת מנהל: מסע 0412' });
};

const choose = async (dialog: HTMLElement, name: string) => {
  fireEvent.click(within(dialog).getByRole('button', { name: /מנהל מסע חדש/ }));
  fireEvent.click(await screen.findByRole('option', { name: new RegExp(`${name} \\(`) }));
};

afterEach(() => vi.restoreAllMocks());

describe('AdminMissionsPage (UC-C30)', () => {
  it('lists every mission with its commander, searchers, coverage and last known point, and no person details', async () => {
    show(
      () =>
        new Response(
          JSON.stringify({
            total: 2,
            items: [
              item({}),
              item({ id: 'm2', name: 'מסע 0410', status: 'ended_located', coverage: null, lastKnownPoint: null }),
            ],
          }),
        ),
    );
    const rows = await screen.findAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(rows[1]!).getByText('רונית לוי')).toBeTruthy();
    expect(within(rows[1]!).getByText('58%')).toBeTruthy();
    expect(within(rows[1]!).getByText('31.7690, 35.1370')).toBeTruthy();
    expect(within(rows[2]!).getAllByText('—').length).toBeGreaterThan(1);
    expect(screen.queryByRole('button', { name: /פתח/ })).toBeNull();
  });

  it('asks the server for the chosen state and says so when nothing matches', async () => {
    const fetch = show(() => new Response(JSON.stringify({ total: 0, items: [] })));
    expect(await screen.findByText('אין מסעות שמתאימים לסינון.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('מצב'), { target: { value: 'paused' } });
    await waitFor(() => expect(fetch.mock.calls.some(([url]) => String(url).includes('status=paused'))).toBe(true));
  });

  it('says when the list cannot be loaded', async () => {
    show(() => new Response('{}', { status: 500 }));
    expect(await screen.findByText('לא ניתן לטעון מסעות מהשרת.')).toBeTruthy();
  });

  it("bounds the chosen days at Israel's midnight", async () => {
    const fetch = serve();
    await screen.findAllByRole('row');
    fireEvent.change(screen.getByLabelText('נפתח מתאריך'), { target: { value: '2026-12-28' } });
    fireEvent.change(screen.getByLabelText('עד תאריך'), { target: { value: '2026-12-28' } });
    await waitFor(() =>
      expect(
        fetch.mock.calls.some(([url]) =>
          String(url).includes('from=2026-12-27T22%3A00%3A00.000Z&to=2026-12-28T21%3A59%3A59.999Z'),
        ),
      ).toBe(true),
    );
  });

  it('filters by the commander chosen', async () => {
    const fetch = serve();
    await screen.findByRole('option', { name: 'דוד כהן' });
    fireEvent.change(screen.getByLabelText('מנהל מסע'), { target: { value: commanders[1]!.id } });
    await waitFor(() =>
      expect(fetch.mock.calls.some(([url]) => String(url).includes(`commanderId=${commanders[1]!.id}`))).toBe(true),
    );
  });

  it('hands a mission to another commander after the admin confirms', async () => {
    const fetch = serve();
    const dialog = await openReplacement();
    expect(within(dialog).getByText(/הגישה של רונית לוי למסע תיפסק מיד/)).toBeTruthy();
    const confirm = within(dialog).getByRole('button', { name: 'החלפת מנהל' });
    expect(confirm).toBeDisabled();
    await choose(dialog, 'דוד כהן');
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false);
    fireEvent.click(confirm);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const [url, init] = fetch.mock.calls.find(([, i]) => i?.method === 'PUT')!;
    expect(String(url)).toContain('/admin/missions/m1/commander');
    expect(init?.body).toBe(JSON.stringify({ commanderId: commanders[1]!.id }));
  });

  it('does not offer the commander who already runs the mission', async () => {
    serve();
    const dialog = await openReplacement();
    fireEvent.click(within(dialog).getByRole('button', { name: /מנהל מסע חדש/ }));
    const list = await screen.findByRole('listbox');
    expect(within(list).getByRole('option', { name: /דוד כהן/ })).toBeTruthy();
    expect(within(list).queryByRole('option', { name: /רונית לוי/ })).toBeNull();
  });

  it('says the mission has ended when the server refuses the replacement', async () => {
    serve({}, () => Response.json({ error: { code: 'MISSION_ENDED', message: 'ended' } }, { status: 409 }));
    const dialog = await openReplacement();
    await choose(dialog, 'דוד כהן');
    fireEvent.click(within(dialog).getByRole('button', { name: 'החלפת מנהל' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('המסע כבר הסתיים');
    // The row behind the dialog is read again as ended, and the message stays.
    await waitFor(() => expect(screen.getByText('הסתיים, הופסק', { selector: 'span' })).toBeTruthy());
    expect(screen.getByRole('dialog')).toHaveTextContent('המסע כבר הסתיים');
  });

  it('sends nothing without a connection', async () => {
    const fetch = serve();
    const dialog = await openReplacement();
    await choose(dialog, 'דוד כהן');
    fetch.goOffline();
    expect(within(dialog).getByRole('button', { name: 'החלפת מנהל' })).toBeDisabled();
    expect(dialog).toHaveTextContent('אין חיבור');
  });

  it('keeps the dialog open and says so when the replacement fails', async () => {
    serve({}, () => Response.json({ error: { code: 'INTERNAL', message: 'boom' } }, { status: 500 }));
    const dialog = await openReplacement();
    await choose(dialog, 'דוד כהן');
    fireEvent.click(within(dialog).getByRole('button', { name: 'החלפת מנהל' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('המנהל לא הוחלף');
  });

  it('offers no replacement for a mission that ended', async () => {
    serve({ status: 'ended_stopped', outcome: 'stopped', endedAt: '2026-12-02T10:00:00.000Z' });
    await screen.findByText('הסתיים, הופסק', { selector: 'span' });
    expect(screen.queryByRole('button', { name: /החלפת מנהל/ })).toBeNull();
  });
});
