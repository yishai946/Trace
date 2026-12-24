import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mission, participants, reportFinding, sightingC } from '../mission/fixtures';
import { answerSeen, newSeenServer } from '../testing/seenServer';
import { ThemeProvider } from '../theme/theme';
import { App } from '.';

const user = { id: '00000000-0000-4000-8000-0000000000c1', name: 'רונית לוי', role: 'commander' };

vi.mock('../map/provider', () => ({ getMapProvider: () => ({}) }));
vi.mock('../map/MissionMap', () => ({ MissionMap: () => <div /> }));
vi.mock('../map/PlaceSearch', () => ({ PlaceSearch: () => null }));
vi.mock('../realtime', () => ({ useMissionLive: () => 'live' }));
vi.mock('../hooks/useOnline', () => ({ useOnline: () => true }));
vi.mock('../hooks/usePhoneLayout', () => ({ usePhoneLayout: () => false }));
vi.mock('../auth', () => ({
  sessionKey: ['session'],
  useSession: () => ({ isPending: false, data: { user } }),
  useSignOut: () => ({ mutate: () => {}, isPending: false, isError: false }),
}));

const json = (body: unknown) => new Response(JSON.stringify(body));

function renderApp(openMission = mission) {
  const seenServer = newSeenServer();
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = String(input);
    const seenAnswer = answerSeen(seenServer, url, init);
    if (seenAnswer) return Promise.resolve(seenAnswer);
    if (url.endsWith('/health'))
      return Promise.resolve(json({ status: 'ok', version: '1', time: '2026-11-08T00:00:00Z' }));
    if (url.endsWith('/polygons') || url.endsWith('/timeline') || url.endsWith('/sos'))
      return Promise.resolve(json([]));
    if (url.endsWith('/participants')) return Promise.resolve(json(participants));
    if (url.endsWith('/reports')) return Promise.resolve(json([reportFinding]));
    if (url.endsWith('/sightings')) return Promise.resolve(json([sightingC]));
    if (url.endsWith('/lkps')) return Promise.resolve(json([]));
    return Promise.resolve(json([openMission]));
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('App: what is new', () => {
  beforeEach(() => {
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never;
  });
  afterEach(() => vi.restoreAllMocks());

  it('floats a new sighting and report, and the number on "דיווחים" goes once the Reports view showed them', async () => {
    renderApp();
    fireEvent.click(await screen.findByText(mission.name));
    expect(await screen.findByRole('alert', { name: 'חדש: תצפית על הנעדר' })).toHaveTextContent('חדש · 2');
    expect(screen.getByRole('link', { name: 'דיווחים, אחד חדש' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'תצפיות, אחת חדשה' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'דיווחים, אחד חדש' }));
    await waitFor(() => expect(screen.getByRole('link', { name: 'דיווחים' })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('link', { name: /מפה/ }));
    expect(screen.getByRole('link', { name: 'דיווחים' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /דיווחים, .*(חדשים|חדש)/ })).not.toBeInTheDocument();
    // Coming back to the map is how the sighting is seen.
    await waitFor(() => expect(screen.queryByRole('link', { name: /תצפיות, .*(חדשות|חדשה)/ })).not.toBeInTheDocument());
  });

  it('marks the sightings seen when the commander opens the Sightings page', async () => {
    renderApp();
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('link', { name: 'תצפיות, אחת חדשה' }));
    expect(await screen.findByRole('region', { name: 'נראה לאחרונה ותצפיות' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('link', { name: /תצפיות, .*(חדשות|חדשה)/ })).not.toBeInTheDocument());
  });

  it('marks a sighting seen when the commander opens it from the banner', async () => {
    renderApp();
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('button', { name: 'פתח' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: /תצפיות, .*(חדשות|חדשה)/ })).not.toBeInTheDocument());
    expect(screen.getByRole('alert', { name: 'חדש: דיווח, ממצא / רמז' })).toBeInTheDocument();
  });

  it('shows a banner for a paused mission, on every view', async () => {
    renderApp({ ...mission, status: 'paused' });
    fireEvent.click(await screen.findByText(mission.name));
    expect(await screen.findByRole('status', { name: 'החיפוש מושהה' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /דיווחים/ }));
    expect(await screen.findByRole('status', { name: 'החיפוש מושהה' })).toBeInTheDocument();
  });
});
