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

function show(answer: () => Response) {
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer());
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdminMissionsPage canCreate onNew={() => {}} />
    </QueryClientProvider>,
  );
  return fetch;
}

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
});
