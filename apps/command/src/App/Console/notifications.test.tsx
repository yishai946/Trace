import type { MissionEvent } from '@trace/schemas';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mission, participants, reportLocated, sightingC, sosActive } from '../../mission/fixtures';
import { ThemeProvider } from '../../theme/theme';
import { App } from '..';

const user = { id: '00000000-0000-4000-8000-0000000000c1', name: 'רונית לוי', role: 'commander' };

// The map needs WebGL, and the live channel a server; stand-ins keep the console under test. The test plays the channel.
const live = vi.hoisted(() => ({ onEvent: undefined as ((event: MissionEvent) => void) | undefined }));
vi.mock('../../map/provider', () => ({ getMapProvider: () => ({}) }));
vi.mock('../../map/MissionMap', () => ({ MissionMap: () => <div /> }));
vi.mock('../../map/PlaceSearch', () => ({ PlaceSearch: () => null }));
vi.mock('../../realtime', () => ({
  useMissionLive: (_id: string | undefined, onEvent?: (event: MissionEvent) => void) => {
    live.onEvent = onEvent;
    return 'live';
  },
}));
vi.mock('../../hooks/useOnline', () => ({ useOnline: () => true }));
const layout = vi.hoisted(() => ({ phone: false }));
vi.mock('../../hooks/usePhoneLayout', () => ({ usePhoneLayout: () => layout.phone }));
vi.mock('../../auth', () => ({
  sessionKey: ['session'],
  useSession: () => ({ isPending: false, data: { user } }),
  useSignOut: () => ({ mutate: () => {}, isPending: false, isError: false }),
}));

const json = (body: unknown) => new Response(JSON.stringify(body));
const sos: MissionEvent = { type: 'sos.saved', missionId: mission.id, sos: sosActive };

async function openMission() {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input);
    if (url.endsWith('/health'))
      return Promise.resolve(json({ status: 'ok', version: '1', time: '2026-11-08T00:00:00Z' }));
    if (url.endsWith('/participants')) return Promise.resolve(json(participants));
    if (/\/(polygons|timeline|messages|reports|sos|sightings)$/.test(url)) return Promise.resolve(json([]));
    return Promise.resolve(json([mission]));
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText(mission.name));
  return screen.findByRole('button', { name: 'התראות' });
}

const send = (event: MissionEvent) => act(() => live.onEvent?.(event));
const located: MissionEvent = { type: 'report.saved', missionId: mission.id, report: reportLocated };

describe('Console notifications', () => {
  beforeEach(() => {
    layout.phone = false;
    live.onEvent = undefined;
    window.sessionStorage.clear();
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never;
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows a popup for a critical action that does not replace anything on screen, and the count on the bell', async () => {
    await openMission();
    expect(screen.getByRole('navigation', { name: 'ניווט מסע' })).toBeInTheDocument();
    send(located);
    const popup = screen.getByRole('alert', { name: 'התראה קריטית' });
    expect(popup).toHaveTextContent('דווח שהנעדר אותר');
    expect(screen.getByRole('button', { name: 'התראות, אחת שלא נקראה' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'ניווט מסע' })).toBeInTheDocument();
  });

  it('counts a missing-person-found report and a sighting, but not the same event twice or another mission', async () => {
    await openMission();
    send({ type: 'report.saved', missionId: mission.id, report: reportLocated });
    send({ type: 'sighting.saved', missionId: mission.id, sighting: sightingC });
    send(sos);
    send(sos);
    send({ ...sos, missionId: '99999999-9999-4999-8999-999999999999' });
    expect(screen.getByRole('button', { name: 'התראות, 3 שלא נקראו' })).toBeInTheDocument();
  });

  it('opens the notifications page from the bell, with the popups gone, and marks all read', async () => {
    const bell = await openMission();
    send(sos);
    send({ type: 'sighting.saved', missionId: mission.id, sighting: sightingC });
    fireEvent.click(bell);
    const page = await screen.findByRole('region', { name: 'התראות' });
    expect(within(page).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument();
    fireEvent.click(within(page).getByRole('button', { name: 'סמן הכל כנקרא' }));
    expect(screen.getByRole('button', { name: 'התראות' })).toBeInTheDocument();
    expect(within(page).getByRole('button', { name: 'סמן הכל כנקרא' })).toBeDisabled();
  });

  it('leads from a notification to what it is about and reads it', async () => {
    await openMission();
    send(located);
    fireEvent.click(within(screen.getByRole('alert', { name: 'התראה קריטית' })).getByRole('button', { name: 'פתח' }));
    expect(await screen.findByRole('region', { name: 'רשימת דיווחים' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'התראות' })).toBeInTheDocument();
  });

  it('keeps a critical popup until it is closed', async () => {
    await openMission();
    send(located);
    fireEvent.click(screen.getByRole('button', { name: 'סגור התראה' }));
    expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'התראות, אחת שלא נקראה' })).toBeInTheDocument();
  });

  it('has the bell and the notifications screen on the phone', async () => {
    layout.phone = true;
    await openMission();
    send(located);
    expect(screen.getByRole('alert', { name: 'התראה קריטית' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'התראות, אחת שלא נקראה' }));
    expect(await screen.findByRole('heading', { name: 'התראות' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'סמן הכל כנקרא' })).toBeEnabled();
  });

  it('raises no popup for an SOS, which has its own window and alert, and lists it as handled once closed', async () => {
    const bell = await openMission();
    send(sos);
    expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'התראות, אחת שלא נקראה' })).toBeInTheDocument();
    send({ type: 'sos.saved', missionId: mission.id, sos: { ...sosActive, status: 'closed' } });
    expect(bell).toHaveAccessibleName('התראות');
    fireEvent.click(bell);
    expect(await screen.findByRole('listitem')).toHaveTextContent('טופל');
  });

  it('shows one popup and counts the rest', async () => {
    await openMission();
    send(located);
    send({ type: 'sighting.saved', missionId: mission.id, sighting: sightingC });
    expect(screen.getAllByRole('alert', { name: 'התראה קריטית' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: '+1 נוספת' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'דלג להתראות' })).toBeInTheDocument();
  });

  const listRegion = () => screen.queryByRole('region', { name: 'התראות' });

  it.each([
    ['the bell again', () => fireEvent.click(screen.getByRole('button', { name: 'התראות' }))],
    ['its close button', () => fireEvent.click(screen.getByRole('button', { name: 'סגור' }))],
    ['Escape', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
  ])('leaves the notifications page by %s, back to the map, with the focus on the bell', async (_how, leave) => {
    const bell = await openMission();
    fireEvent.click(bell);
    expect(listRegion()).toBeInTheDocument();
    leave();
    // Closing goes back in the browser's history, which answers on a later turn.
    await waitFor(() => expect(listRegion()).not.toBeInTheDocument());
    expect(bell).toHaveFocus();
  });

  it('returns to the page the commander was on before the notifications', async () => {
    const bell = await openMission();
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'ניווט מסע' })).getByRole('link', { name: /ציר זמן/ }),
    );
    fireEvent.click(bell);
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(await screen.findByRole('region', { name: 'ציר זמן מבצעי' })).toBeInTheDocument();
  });

  it('closes the notifications screen on the phone and focuses the bell of the mission bar', async () => {
    layout.phone = true;
    fireEvent.click(await openMission());
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'התראות' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'התראות' })).toHaveFocus();
  });
});
