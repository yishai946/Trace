import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  eventSamples,
  messageCritical,
  messageNormal,
  mission,
  participants,
  reportFinding,
  reportLocated,
  sosActive,
} from '../mission/fixtures';
import { answerSeen, newSeenServer } from '../testing/seenServer';
import { ThemeProvider } from '../theme/theme';
import { App } from '.';

const user = { id: '00000000-0000-4000-8000-0000000000c1', name: 'רונית לוי', role: 'commander' };

// The map needs WebGL, and the live channel a server; stand-ins keep the screen under test.
vi.mock('../map/provider', () => ({ getMapProvider: () => ({}) }));
vi.mock('../map/MissionMap', () => ({ MissionMap: () => <div /> }));
vi.mock('../map/PlaceSearch', () => ({ PlaceSearch: () => null }));
vi.mock('../realtime', () => ({ useMissionLive: () => 'live' }));
vi.mock('../hooks/useOnline', () => ({ useOnline: () => true }));
const layout = vi.hoisted(() => ({ phone: false }));
vi.mock('../hooks/usePhoneLayout', () => ({ usePhoneLayout: () => layout.phone }));
vi.mock('../auth', () => ({
  sessionKey: ['session'],
  useSession: () => ({ isPending: false, data: { user } }),
  useSignOut: () => ({ mutate: () => {}, isPending: false, isError: false }),
}));

const json = (body: unknown) => new Response(JSON.stringify(body));

/** What `GET /sos` answers: a list, `'fail'` for a server error, or `'offline'` for no answer at all. */
function renderApp(sos: unknown[] | 'fail' | 'offline' = [], openMission = mission) {
  const seenServer = newSeenServer();
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = String(input);
    const seenAnswer = answerSeen(seenServer, url, init);
    if (seenAnswer) return Promise.resolve(seenAnswer);
    if (url.endsWith('/health'))
      return Promise.resolve(json({ status: 'ok', version: '1', time: '2026-11-08T00:00:00Z' }));
    if (url.endsWith('/polygons')) return Promise.resolve(json([]));
    if (url.endsWith('/timeline')) return Promise.resolve(json([eventSamples['mission.details_changed']]));
    if (url.endsWith('/participants')) return Promise.resolve(json(participants));
    if (url.endsWith('/messages')) return Promise.resolve(json([]));
    if (url.endsWith('/reports')) return Promise.resolve(json([]));
    if (url.endsWith('/sos') && sos === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
    if (url.endsWith('/sos')) return Promise.resolve(sos === 'fail' ? new Response('{}', { status: 500 }) : json(sos));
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

async function openDetails() {
  fireEvent.click(await screen.findByText(mission.name));
  const link = await screen.findByRole('button', { name: 'פרטי מסע' });
  fireEvent.click(link);
  return link;
}

describe('App ended mission', () => {
  beforeEach(() => {
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never;
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows the read-only summary on the map of an ended mission, and none on a live one', async () => {
    const endedAt = '2026-11-08T11:52:00Z';
    const located = { position: mission.rallyPoint, locatedAt: endedAt, note: null, endedAt };
    renderApp([], { ...mission, status: 'ended_located', located });
    fireEvent.click(await screen.findByText(mission.name));
    expect(await screen.findByRole('complementary', { name: 'סיכום מסע' })).toBeInTheDocument();
    expect(screen.getByText('הנעדר אותר')).toBeInTheDocument();
  });

  it('shows no summary on a live mission', async () => {
    renderApp();
    fireEvent.click(await screen.findByText(mission.name));
    await screen.findByRole('button', { name: 'פרטי מסע' });
    expect(screen.queryByRole('complementary', { name: 'סיכום מסע' })).not.toBeInTheDocument();
  });
});

describe('App mission details', () => {
  beforeEach(() => {
    // jsdom has no matchMedia; the theme provider reads it.
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never;
  });
  afterEach(() => vi.restoreAllMocks());

  it('opens the details without a React error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderApp();
    await openDetails();
    expect(await screen.findByRole('form', { name: 'פרטי מסע ונעדר' })).toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
  });

  it('shows the recent changes of the mission, loaded when the details open', async () => {
    renderApp();
    await openDetails();
    const changes = await screen.findByRole('region', { name: 'שינויים אחרונים' });
    expect(await within(changes).findByText('עודכנו: תיאור / לבוש, מידע רלוונטי')).toBeInTheDocument();
    expect(vi.mocked(globalThis.fetch).mock.calls.map(([input]) => String(input))).toContain(
      `/api/missions/${mission.id}/timeline`,
    );
  });

  it('opens the Timeline from the recent changes', async () => {
    renderApp();
    await openDetails();
    const changes = await screen.findByRole('region', { name: 'שינויים אחרונים' });
    fireEvent.click(within(changes).getByRole('link', { name: 'ציר זמן' }));
    await waitFor(() => expect(screen.queryByRole('form', { name: 'פרטי מסע ונעדר' })).not.toBeInTheDocument());
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  it('opens the details from the top bar and returns to the map from it', async () => {
    renderApp();
    const link = await openDetails();
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'מפה' })).not.toHaveAttribute('aria-current');
    // "בטל שינויים" only undoes the changes; the navigation leads back to the map.
    expect(await screen.findByRole('button', { name: 'בטל שינויים' })).toBeDisabled();
    fireEvent.click(screen.getByRole('link', { name: 'מפה' }));
    await waitFor(() => expect(screen.queryByRole('form', { name: 'פרטי מסע ונעדר' })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'מפה' })).toHaveAttribute('aria-current', 'page');
  });

  it('has no rally point item in the navigation: the rally point, the control and the join code live in the details', async () => {
    renderApp();
    fireEvent.click(await screen.findByText(mission.name));
    await screen.findByRole('button', { name: 'פרטי מסע' });
    expect(screen.queryByRole('link', { name: 'נקודת כינוס' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'נקודת כינוס' })).not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'בקרת מסע' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'קוד הצטרפות' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'פרטי מסע' }));
    expect(await screen.findByRole('region', { name: 'בקרת מסע' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'קוד הצטרפות' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'נקודת כינוס' })).toBeInTheDocument();
  });

  it('shows no searchers panel on the operational map: the searchers have a page of their own', async () => {
    renderApp();
    fireEvent.click(await screen.findByText(mission.name));
    await screen.findByRole('link', { name: 'מחפשים' });
    expect(screen.queryByRole('region', { name: 'מחפשים' })).not.toBeInTheDocument();
  });

  it('puts one color-scheme button in the app bar', async () => {
    renderApp();
    fireEvent.click(await screen.findByText(mission.name));
    await screen.findByRole('button', { name: 'פרטי מסע' });
    expect(screen.getByRole('button', { name: /^ערכת צבעים: / })).toBeInTheDocument();
  });

  it('opens the messages screen from the mission navigation', async () => {
    renderApp();
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('link', { name: 'הודעות' }));

    expect(await screen.findByRole('heading', { name: 'הודעה חדשה' })).toBeInTheDocument();
    await waitFor(() =>
      expect(vi.mocked(globalThis.fetch).mock.calls.map(([input]) => String(input))).toContain(
        `/api/missions/${mission.id}/messages`,
      ),
    );
    expect(await screen.findByText('עוד לא נשלחו הודעות במסע הזה.')).toBeInTheDocument();
  });

  it('keeps the SOS alert on the Messages page, and pins the SOS on the Timeline instead', async () => {
    renderApp([sosActive]);
    fireEvent.click(await screen.findByText(mission.name));
    // The window that blocks the screen comes first; the alert stays after it is acknowledged.
    fireEvent.click(await screen.findByRole('button', { name: 'ראיתי' }));
    fireEvent.click(await screen.findByRole('link', { name: /הודעות/ }));
    expect(await screen.findByRole('alert', { name: 'התראת SOS' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /ציר זמן/ }));
    expect(await screen.findByRole('region', { name: 'SOS פעיל' })).toBeInTheDocument();
    expect(screen.queryByRole('alert', { name: 'התראת SOS' })).toBeNull();
  });

  it('says the SOS state is unknown on every page when it cannot be loaded', async () => {
    renderApp('fail');
    fireEvent.click(await screen.findByText(mission.name));
    expect(await screen.findByRole('alert', { name: 'מצב SOS לא ידוע' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /הודעות/ }));
    expect(await screen.findByRole('alert', { name: 'מצב SOS לא ידוע' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ציר זמן, המצב לא ידוע' })).toBeInTheDocument();
  });

  it('shows no unknown SOS alert when the server does not answer', async () => {
    renderApp('offline');
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('link', { name: /הודעות/ }));
    expect(await screen.findByRole('link', { name: 'ציר זמן, המצב לא ידוע' })).toBeInTheDocument();
    expect(screen.queryByRole('alert', { name: 'מצב SOS לא ידוע' })).toBeNull();
  });

  it('opens the reports screen from the mission navigation', async () => {
    renderApp();
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('link', { name: 'דיווחים' }));

    expect(await screen.findByRole('heading', { name: 'דיווחים' })).toBeInTheDocument();
    await waitFor(() =>
      expect(vi.mocked(globalThis.fetch).mock.calls.map(([input]) => String(input))).toContain(
        `/api/missions/${mission.id}/reports`,
      ),
    );
    expect(await screen.findByText('עוד לא התקבלו דיווחים במסע הזה.')).toBeInTheDocument();
  });

  it('N1: sends one delete request when the confirmation is pressed twice at once', async () => {
    renderApp();
    const calls = () => vi.mocked(globalThis.fetch).mock.calls;
    vi.mocked(globalThis.fetch).mockImplementation(((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith(`/reports/${reportFinding.id}`) && init?.method === 'DELETE') {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (url.endsWith('/reports')) return Promise.resolve(json([reportFinding]));
      if (url.endsWith('/health'))
        return Promise.resolve(json({ status: 'ok', version: '1', time: '2026-11-08T00:00:00Z' }));
      if (url.endsWith('/polygons')) return Promise.resolve(json([]));
      if (url.endsWith('/participants')) return Promise.resolve(json(participants));
      return Promise.resolve(json([mission]));
    }) as never);
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('link', { name: /דיווחים/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'מחק' }));
    const confirm = await screen.findByRole('button', { name: 'מחק דיווח' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(calls().filter(([, init]) => init?.method === 'DELETE')).toHaveLength(1));
  });
});

describe('App on the phone: reports', () => {
  const handled = { ...reportLocated, status: 'handled' as const };
  const calls = () => vi.mocked(globalThis.fetch).mock.calls;

  beforeEach(() => {
    layout.phone = true;
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never;
  });
  afterEach(() => {
    layout.phone = false;
    vi.restoreAllMocks();
  });

  function renderPhone() {
    renderApp();
    vi.mocked(globalThis.fetch).mockImplementation(((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith(`/reports/${reportLocated.id}/handle`) && init?.method === 'POST') {
        return Promise.resolve(json(handled));
      }
      if (url.endsWith('/reports')) return Promise.resolve(json([reportLocated, reportFinding]));
      if (url.endsWith('/health'))
        return Promise.resolve(json({ status: 'ok', version: '1', time: '2026-11-08T00:00:00Z' }));
      if (url.endsWith('/polygons')) return Promise.resolve(json([]));
      if (url.endsWith('/participants')) return Promise.resolve(json(participants));
      return Promise.resolve(json([mission]));
    }) as never);
  }

  it('AP1: the critical alert opens the Reports screen on its report', async () => {
    renderPhone();
    fireEvent.click(await screen.findByText(mission.name));
    const alert = await screen.findByRole('alert', { name: 'התראה קריטית' });
    fireEvent.click(within(alert).getByRole('button', { name: 'פתח' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'דיווחים' })).toBeInTheDocument();
    const card = await screen.findByRole('region', { name: 'פרטי דיווח' });
    expect(within(card).getByRole('heading', { name: 'הנעדר אותר' })).toBeInTheDocument();
  });

  it('AP2: the tab bar opens the Reports screen and the board item returns to the map', async () => {
    renderPhone();
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('link', { name: 'דיווחים, 2 חדשים' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'דיווחים' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'לוח' }));
    expect(await screen.findByRole('tablist', { name: 'תצוגה' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'דיווחים' })).not.toBeInTheDocument();
  });

  it('AP3: marks the located report Handled once, and the alert goes', async () => {
    renderPhone();
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('link', { name: 'דיווחים, 2 חדשים' }));
    const handle = await screen.findByRole('button', { name: 'סמן כטופל' });
    fireEvent.click(handle);
    fireEvent.click(handle);
    await waitFor(() =>
      expect(
        calls().filter(
          ([input, init]) => String(input).endsWith(`/reports/${reportLocated.id}/handle`) && init?.method === 'POST',
        ),
      ).toHaveLength(1),
    );
    fireEvent.click(screen.getByRole('link', { name: /לוח/ }));
    await waitFor(() => expect(screen.queryByRole('alert', { name: 'התראה קריטית' })).not.toBeInTheDocument());
  });

  it('AP6: the bar opens the mission control over the map and closes it again (Cm13)', async () => {
    renderPhone();
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('button', { name: 'בקרת מסע', expanded: false }));
    const panel = await screen.findByRole('region', { name: 'בקרת מסע' });
    expect(within(panel).getByRole('radio', { name: 'הנעדר אותר' })).not.toBeChecked();
    expect(screen.getByRole('navigation', { name: 'ניווט ראשי' })).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'סגור' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'בקרת מסע' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'בקרת מסע', expanded: false })).toBeInTheDocument();
  });

  it('AP7: the critical alert opens the mission control to verify and end the mission', async () => {
    renderPhone();
    fireEvent.click(await screen.findByText(mission.name));
    const alert = await screen.findByRole('alert', { name: 'התראה קריטית' });
    fireEvent.click(within(alert).getByRole('button', { name: 'אמת וסיים מסע…' }));
    expect(await screen.findByRole('region', { name: 'בקרת מסע' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'בקרת מסע', expanded: true })).toBeInTheDocument();
  });
});

describe('App on the phone: messages', () => {
  const messagesUrl = `/missions/${mission.id}/messages`;
  const calls = () => vi.mocked(globalThis.fetch).mock.calls;
  const isMessages = ([input]: Parameters<typeof fetch>) => String(input).endsWith(messagesUrl);

  beforeEach(() => {
    layout.phone = true;
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never;
  });
  afterEach(() => {
    layout.phone = false;
    vi.restoreAllMocks();
  });

  function renderPhone() {
    renderApp();
    vi.mocked(globalThis.fetch).mockImplementation(((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/messages') && init?.method === 'POST') return Promise.resolve(json(messageNormal));
      if (url.endsWith('/messages')) return Promise.resolve(json([messageCritical]));
      if (url.endsWith('/reports')) return Promise.resolve(json([]));
      if (url.endsWith('/health'))
        return Promise.resolve(json({ status: 'ok', version: '1', time: '2026-11-08T00:00:00Z' }));
      if (url.endsWith('/polygons')) return Promise.resolve(json([]));
      if (url.endsWith('/participants')) return Promise.resolve(json(participants));
      return Promise.resolve(json([mission]));
    }) as never);
  }

  it('AP4: the tab bar opens the Messages screen with the latest message, and the board item returns', async () => {
    renderPhone();
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('link', { name: 'הודעות' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'הודעות' })).toBeInTheDocument();
    const card = await screen.findByRole('region', { name: 'נשלחה לאחרונה' });
    expect(within(card).getByText(messageCritical.body)).toBeInTheDocument();
    expect(calls().some(([input, init]) => isMessages([input]) && (init?.method ?? 'GET') === 'GET')).toBe(true);
    fireEvent.click(screen.getByRole('link', { name: 'לוח' }));
    expect(screen.queryByRole('heading', { level: 1, name: 'הודעות' })).not.toBeInTheDocument();
  });

  it('AP5: sends one message on a double click and shows it as the latest', async () => {
    renderPhone();
    fireEvent.click(await screen.findByText(mission.name));
    fireEvent.click(await screen.findByRole('link', { name: 'הודעות' }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'טקסט חופשי' }), { target: { value: 'שלום' } });
    const send = screen.getByRole('button', { name: /^שלח/ });
    fireEvent.click(send);
    fireEvent.click(send);
    await waitFor(() =>
      expect(calls().filter(([input, init]) => isMessages([input]) && init?.method === 'POST')).toHaveLength(1),
    );
    const post = calls().find(([input, init]) => isMessages([input]) && init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      target: { kind: 'mission' },
      urgency: 'normal',
      body: 'שלום',
    });
    const card = await screen.findByRole('region', { name: 'נשלחה לאחרונה' });
    await waitFor(() => expect(within(card).getByText(messageNormal.body)).toBeInTheDocument());
  });
});
