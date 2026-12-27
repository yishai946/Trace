import type { LngLat } from '@trace/geo';
import type { MapProvider } from '@trace/map';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NewMissionPage, type NewMissionPageProps } from '.';

const CLICKED: LngLat = [35.1335, 31.7835];

// The map needs WebGL; a stand-in reports a click at a fixed place while a point is being placed.
vi.mock('../../map/MissionMap', () => ({
  MissionMap: ({ onMapClick }: { onMapClick?: (point: LngLat) => void }) => (
    <button type="button" disabled={!onMapClick} onClick={() => onMapClick?.(CLICKED)}>
      לחיצה על המפה
    </button>
  ),
}));

const ronit = { id: '11111111-1111-4111-8111-111111111111', name: 'רונית לוי', email: 'r@x.il', activeMissions: 1 };
const created = { id: 'm9', name: 'מסע', status: 'active', joinCode: 'AB-123', commanderId: ronit.id };
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** The API: the commanders to pick from, the ground type, and the answer to the create call. */
function mockApi() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    if (init?.method === 'POST') return reply(created, 201);
    if (String(url).includes('ground-type')) return reply({ inferred: null, reason: null });
    return reply([ronit]);
  });
}

function renderPage(props: Partial<NewMissionPageProps> = {}) {
  if (!vi.isMockFunction(globalThis.fetch)) mockApi();
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } });
  const onCreated = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <NewMissionPage
        provider={{} as MapProvider}
        themeId="night"
        online
        onCancel={() => {}}
        onCreated={onCreated}
        {...props}
      />
    </QueryClientProvider>,
  );
  return { onCreated };
}

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const map = () => screen.getByRole('button', { name: 'לחיצה על המפה' });

/** Both points on the map and the time of the last sighting, ready for the second step. */
function placePointsAndTime() {
  fireEvent.click(map());
  fireEvent.click(map());
  press('עכשיו');
}

describe('NewMissionPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('starts on the first step: the last known point is set by the first click, the rally point by the second', () => {
    renderPage();
    expect(screen.getByRole('button', { name: /הבא: הנעדר/ })).toBeDisabled();
    expect(screen.getByText(/חסר: נקודת נראה לאחרונה/)).toBeInTheDocument();
    fireEvent.click(map());
    expect(screen.getByText(/חסר: שעת הנראה לאחרונה, נקודת כינוס/)).toBeInTheDocument();
    fireEvent.click(map());
    expect(map()).toBeDisabled();
  });

  it('moves on once the points and the time are set, and can skip the missing person', async () => {
    renderPage();
    placePointsAndTime();
    press(/הבא: הנעדר/);
    expect(screen.getByLabelText('שם הנעדר')).toBeInTheDocument();
    expect(map()).toBeDisabled();
    expect(screen.getByText(/לפני פתיחה עוד יידרש: מנהל מסע/)).toBeInTheDocument();
    press(/דלג לשיבוץ ופתיחה/);
    expect(await screen.findByRole('radio', { name: /רונית לוי/ })).toBeInTheDocument();
  });

  it('opens the mission for the chosen commander and shows its code', async () => {
    const fetch = mockApi();
    const { onCreated } = renderPage();
    placePointsAndTime();
    press(/הבא: הנעדר/);
    press(/דלג לשיבוץ ופתיחה/);
    expect(screen.getByRole('button', { name: 'צור מסע ופתח' })).toBeDisabled();
    fireEvent.click(await screen.findByRole('radio', { name: /רונית לוי/ }));
    expect(screen.getByText('הכול מוכן לפתיחה')).toBeInTheDocument();
    press('צור מסע ופתח');
    expect(await screen.findByText('AB-123')).toBeInTheDocument();
    const post = fetch.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(String(post?.[1]?.body)).toContain(ronit.id);
    fireEvent.click(screen.getAllByRole('button', { name: 'חזרה לרשימת המסעות' }).at(-1) as HTMLElement);
    expect(onCreated).toHaveBeenCalledOnce();
  });

  it('goes back to a step from the summary', async () => {
    renderPage();
    placePointsAndTime();
    press(/הבא: הנעדר/);
    press(/דלג לשיבוץ ופתיחה/);
    fireEvent.click((await screen.findAllByRole('button', { name: 'עריכה' }))[2] as HTMLElement);
    expect(screen.getByLabelText('שם הנעדר')).toBeInTheDocument();
  });

  it('cannot open without a connection', async () => {
    renderPage({ online: false });
    expect(screen.getByText(/אין חיבור לשרת/)).toBeInTheDocument();
  });
});
