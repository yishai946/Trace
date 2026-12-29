import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mission, participants, sosActive } from '../../mission/fixtures';
import { answerSeen, newSeenServer } from '../../testing/seenServer';
import { ThemeProvider } from '../../theme/theme';
import { App } from '..';

const user = { id: '00000000-0000-4000-8000-0000000000c1', name: 'רונית לוי', role: 'commander' };

vi.mock('../../map/provider', () => ({ getMapProvider: () => ({}) }));
vi.mock('../../map/MissionMap', () => ({ MissionMap: () => <div /> }));
vi.mock('../../map/PlaceSearch', () => ({ PlaceSearch: () => null }));
vi.mock('../../realtime', () => ({ useMissionLive: () => 'live' }));
vi.mock('../../hooks/useOnline', () => ({ useOnline: () => true }));
vi.mock('../../hooks/usePhoneLayout', () => ({ usePhoneLayout: () => false }));
vi.mock('../../auth', () => ({
  sessionKey: ['session'],
  useSession: () => ({ isPending: false, data: { user } }),
  useSignOut: () => ({ mutate: () => {}, isPending: false, isError: false }),
}));

const json = (body: unknown) => new Response(JSON.stringify(body));
const otherMission = { ...mission, id: '00000000-0000-4000-8000-000000000002', name: 'מסע 0413' };
const sosElsewhere = { ...sosActive, id: '00000000-0000-4000-8000-0000000009b2', missionId: otherMission.id };

function renderApp(active: unknown[] | 'fail') {
  const seenServer = newSeenServer();
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = String(input);
    const seenAnswer = answerSeen(seenServer, url, init);
    if (seenAnswer) return Promise.resolve(seenAnswer);
    if (url.endsWith('/health'))
      return Promise.resolve(json({ status: 'ok', version: '1', time: '2026-11-08T00:00:00Z' }));
    if (url.endsWith('/sos/active'))
      return Promise.resolve(active === 'fail' ? new Response('{}', { status: 500 }) : json(active));
    if (url.endsWith('/participants')) return Promise.resolve(json(participants));
    if (/\/(polygons|timeline|messages|reports|sos|sightings)$/.test(url)) return Promise.resolve(json([]));
    return Promise.resolve(json([mission, otherMission]));
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('SOS dialog on the mission list (UC-C14)', () => {
  beforeEach(() => {
    localStorage.clear();
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never;
  });
  afterEach(() => vi.restoreAllMocks());

  it('blocks the mission list with an SOS of a mission that is not open', async () => {
    renderApp([sosElsewhere]);
    const dialog = await screen.findByRole('alertdialog', { name: 'SOS חדש' });
    expect(dialog).toHaveTextContent('דנה כהן');
    expect(dialog).toHaveTextContent('מסע 0413');
  });

  it('opens that mission on its Timeline', async () => {
    renderApp([sosElsewhere]);
    fireEvent.click(await screen.findByRole('button', { name: 'פתח SOS' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await screen.findByRole('heading', { name: 'ציר זמן מבצעי' })).toBeInTheDocument();
    expect(screen.getByText('מסע 0413')).toBeInTheDocument();
  });

  it('does not block the list when nothing is active, or when the read fails', async () => {
    renderApp('fail');
    await screen.findByText(mission.name);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
