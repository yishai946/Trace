import { QueryClient } from '@tanstack/react-query';
import { Linking, Vibration } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SosScreen } from '.';
import { missionKeys } from '../../mission/queries';
import { makeMissionOf } from '../../messages/fixtures';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { SOS_HOLD_MS } from '../../sos/useHoldToActivate';
import { makeSos } from '../../sos/fixtures';
import { useUndeliveredStore } from '../../sos/undeliveredSos';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const network = vi.hoisted(() => ({ state: { isConnected: true, isInternetReachable: true } }));
vi.mock('expo-network', () => ({ getNetworkStateAsync: vi.fn(async () => network.state) }));
const router = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), canGoBack: () => true }));
vi.mock('expo-router', () => ({ useRouter: () => router, useIsFocused: () => true, useFocusEffect: () => undefined }));
const live = vi.hoisted(() => ({ fix: null as object | null }));
vi.mock('../../location/useLiveFix', () => ({ useLiveFix: () => live.fix }));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const closedByCommander = makeSos({
  status: 'closed',
  closedAt: '2026-10-03T17:10:00.000Z',
  closedBy: { role: 'commander', name: 'רן' },
});

let client: QueryClient;
let fetchMock: ReturnType<typeof vi.fn>;
let existing: unknown[] = [];

function posts(path: string) {
  return fetchMock.mock.calls.filter(([url, init]) => String(url).endsWith(path) && init?.method === 'POST');
}
const sosButton = () => screen.getByRole('button', { name: /הפעל SOS/ });
const hold = (ms: number) => {
  fireEvent.mouseDown(sosButton());
  act(() => vi.advanceTimersByTime(ms));
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't1',
    restored: true,
    missionId: MISSION_ID,
    participation: assigned,
  });
  useUndeliveredStore.setState(useUndeliveredStore.getInitialState());
  existing = [];
  live.fix = { position: [35.0098, 31.7452], accuracy: 5, at: 1_790_000_000_000 };
  router.back.mockClear();
  fetchMock = vi.fn(async (url: string, init?: { method?: string }) => {
    if (String(url).endsWith('/sos') && init?.method === 'POST') return json(makeSos({ message: 'נפלתי' }), 201);
    if (String(url).endsWith('/sos')) return json(existing);
    if (String(url).endsWith('/polygons')) return json([]);
    return json({ error: { code: 'NOT_FOUND', message: 'x' } }, 404);
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  network.state = { isConnected: true, isInternetReachable: true };
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const view = () =>
  render(<SosScreen />, { wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders> });

describe('SosScreen activation', () => {
  it('sends the SOS with the message and location after a 3 second hold and shows the active state with a close option', async () => {
    view();
    fireEvent.change(screen.getByLabelText('מה קרה? (רשות)'), { target: { value: 'נפלתי' } });
    hold(SOS_HOLD_MS);
    await waitFor(() => expect(posts('/sos')).toHaveLength(1));
    expect(JSON.parse(posts('/sos')[0]?.[1].body)).toEqual({
      message: 'נפלתי',
      location: {
        position: { type: 'Point', coordinates: [35.0098, 31.7452] },
        recordedAt: new Date(1_790_000_000_000).toISOString(),
        accuracy: 5,
      },
      track: [],
    });
    expect(await screen.findByLabelText('SOS פעיל')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'סגור SOS…' })).toBeInTheDocument();
  });

  // The server may attach the last position it knows: without its time an old one reads as current (#772).
  it.each([
    ['today', '2026-10-03T16:41:00.000Z', { hour: '2-digit', minute: '2-digit' }],
    ['on an earlier day', '2026-10-01T16:41:00.000Z', { day: 'numeric', month: 'numeric' }],
  ] as const)('says when a location taken %s was taken', async (_day, recordedAt, format) => {
    const sos = makeSos();
    existing = [makeSos({ location: sos.location && { ...sos.location, recordedAt } })];
    view();
    const taken = new Date(recordedAt).toLocaleString('he-IL', format);
    expect(await screen.findByText(new RegExp(`נקלט ב-.*${taken.replace('.', '\\.')}`))).toBeInTheDocument();
  });

  // Android drops the release of a view removed under the finger, and the next tap anywhere is then lost (#644).
  it('keeps the held button mounted, out of sight, until the finger lifts', async () => {
    view();
    const held = sosButton();
    hold(SOS_HOLD_MS);
    expect(await screen.findByLabelText('SOS פעיל')).toBeInTheDocument();
    expect(held).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /הפעל SOS/ })).toBeNull();

    fireEvent.mouseUp(held);
    await waitFor(() => expect(held).not.toBeInTheDocument());
  });

  it('has no hold button when the SOS was active before the screen opened', async () => {
    existing = [makeSos()];
    view();
    await screen.findByLabelText('SOS פעיל');
    expect(screen.queryByRole('button', { name: /הפעל SOS/, hidden: true })).toBeNull();
  });

  it('sends nothing when the button is released early or only tapped', () => {
    view();
    hold(SOS_HOLD_MS - 500);
    fireEvent.mouseUp(sosButton());
    act(() => vi.advanceTimersByTime(SOS_HOLD_MS));
    fireEvent.click(sosButton());
    expect(posts('/sos')).toHaveLength(0);
  });

  it('sends one SOS when the hold is repeated while sending', async () => {
    view();
    hold(SOS_HOLD_MS);
    hold(SOS_HOLD_MS);
    await waitFor(() => expect(screen.getByLabelText('SOS פעיל')).toBeInTheDocument());
    expect(posts('/sos')).toHaveLength(1);
  });

  it('says the SOS was not delivered with no connection, sends nothing and offers to dial emergency services', async () => {
    network.state = { isConnected: false, isInternetReachable: false };
    const open = vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const vibrate = vi.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    view();
    fireEvent.change(screen.getByLabelText('מה קרה? (רשות)'), { target: { value: 'עזרה' } });
    hold(SOS_HOLD_MS);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('ה-SOS לא נמסר');
    // At the top of the screen, above the hold button, so it is never cut off below the fold; and the phone vibrates.
    expect(alert.compareDocumentPosition(sosButton()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(alert).toHaveTextContent(/אין חיבור/);
    expect(posts('/sos')).toHaveLength(0);
    expect(screen.getByLabelText('מה קרה? (רשות)')).toHaveValue('עזרה');
    fireEvent.click(screen.getByRole('button', { name: /חירום 100/ }));
    expect(open).toHaveBeenCalledWith('tel:100');
  });

  it('sends on the next hold once the connection is back and the not-delivered card goes away', async () => {
    network.state = { isConnected: false, isInternetReachable: false };
    view();
    hold(SOS_HOLD_MS);
    expect(await screen.findByText('ה-SOS לא נמסר')).toBeInTheDocument();
    fireEvent.mouseUp(sosButton());
    network.state = { isConnected: true, isInternetReachable: true };
    hold(SOS_HOLD_MS);
    await waitFor(() => expect(screen.getByLabelText('SOS פעיל')).toBeInTheDocument());
    expect(posts('/sos')).toHaveLength(1);
    expect(screen.queryByText('ה-SOS לא נמסר')).toBeNull();
  });

  it('shows an error and keeps the message when sending fails, and sends again on the next hold', async () => {
    fetchMock.mockImplementation(async (url: string, init?: { method?: string }) =>
      String(url).endsWith('/sos') && init?.method === 'POST'
        ? json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, 500)
        : json([]),
    );
    view();
    fireEvent.change(screen.getByLabelText('מה קרה? (רשות)'), { target: { value: 'עזרה' } });
    hold(SOS_HOLD_MS);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('ה-SOS לא נמסר');
    expect(alert).toHaveTextContent(/השרת/);
    expect(screen.getByRole('button', { name: /חירום 100/ })).toBeInTheDocument();
    expect(screen.getByLabelText('מה קרה? (רשות)')).toHaveValue('עזרה');
    expect(screen.queryByLabelText('SOS פעיל')).toBeNull();
    fireEvent.mouseUp(sosButton());
    hold(SOS_HOLD_MS);
    await waitFor(() => expect(posts('/sos')).toHaveLength(2));
  });

  it.each([
    ['PARTICIPATION_ENDED', 409, /הפעילות שלך הסתיימה/],
    ['FORBIDDEN', 403, /אין לך הרשאה/],
  ])('says why when sending fails with %s and still offers the emergency call', async (code, status, text) => {
    fetchMock.mockImplementation(async (url: string, init?: { method?: string }) =>
      String(url).endsWith('/sos') && init?.method === 'POST'
        ? json({ error: { code, message: 'x' } }, status)
        : json([]),
    );
    view();
    hold(SOS_HOLD_MS);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(text);
    expect(alert).not.toHaveTextContent(/אין חיבור/);
    expect(screen.getByRole('button', { name: /חירום 100/ })).toBeInTheDocument();
  });

  it('says before sending who it goes to, under which callsign and from where, with a way back', () => {
    view();
    expect(screen.getByText(/^נשלח למנהל/)).toBeInTheDocument();
    expect(screen.getByText(/יישלח כקריאה .07. עם המיקום/)).toHaveTextContent('31.7452, 35.0098');
    fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('says the location is not available when the phone has none', () => {
    live.fix = null;
    view();
    expect(screen.getByText(/המיקום לא זמין/)).toBeInTheDocument();
  });

  // The call comes before another try: with no connection a dialer is what still works.
  it('puts both calls above the hold button, which now offers another try, once the SOS was not delivered', async () => {
    network.state = { isConnected: false, isInternetReachable: false };
    client.setQueryData(missionKeys.mission(MISSION_ID), makeMissionOf('+972501234567'));
    view();
    hold(SOS_HOLD_MS);
    const alert = await screen.findByRole('alert');
    const emergency = screen.getByRole('button', { name: /חירום 100/ });
    const commander = screen.getByRole('button', { name: 'התקשר למנהל' });
    const after = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(after(alert, emergency)).toBe(true);
    expect(after(emergency, commander)).toBe(true);
    expect(after(commander, sosButton())).toBe(true);
    fireEvent.mouseUp(sosButton());
    expect(screen.getByText('החזק לניסיון נוסף')).toBeInTheDocument();
  });

  // A ready message only fills the field: the SOS still goes by the hold alone (decision 24).
  it('fills the message from a ready one without sending, and sends it, edited, on the hold', async () => {
    view();
    fireEvent.click(screen.getByRole('button', { name: 'נפלתי' }));
    const field = screen.getByLabelText('מה קרה? (רשות)');
    expect(field).toHaveValue('נפלתי');
    expect(posts('/sos')).toHaveLength(0);
    fireEvent.change(field, { target: { value: 'נפלתי, כאב ברגל' } });
    hold(SOS_HOLD_MS);
    await waitFor(() => expect(posts('/sos')).toHaveLength(1));
    expect(JSON.parse(posts('/sos')[0]?.[1].body).message).toBe('נפלתי, כאב ברגל');
  });

  it('limits the message to the allowed length', () => {
    view();
    expect(screen.getByLabelText('מה קרה? (רשות)')).toHaveAttribute('maxlength', '500');
  });

  it('shows the character counter as one left-to-right run near the limit only', () => {
    view();
    expect(screen.queryByText(/\/500/)).toBeNull();
    fireEvent.change(screen.getByLabelText('מה קרה? (רשות)'), { target: { value: 'א'.repeat(450) } });
    expect(screen.getByText('\u2066450/500\u2069')).toBeInTheDocument();
  });
});

describe('SosScreen close errors', () => {
  const failClose = (status: number, code: string) => {
    existing = [makeSos()];
    fetchMock.mockImplementation(async (url: string, init?: { method?: string }) =>
      String(url).endsWith('/close')
        ? json({ error: { code, message: 'x' } }, status)
        : String(url).endsWith('/sos') && init?.method !== 'POST'
          ? json(existing)
          : json([]),
    );
  };
  const tryClose = async () => {
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'סגור SOS…' }));
    fireEvent.click(screen.getByRole('button', { name: 'כן, סגור את ה-SOS' }));
  };

  it.each([
    ['PARTICIPATION_ENDED', 409, /הפעילות שלך הסתיימה/],
    ['FORBIDDEN', 403, /אין לך הרשאה לסגור/],
  ])('says why closing fails with %s', async (code, status, text) => {
    failClose(status, code);
    await tryClose();
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(screen.queryByText(/בדוק את החיבור/)).toBeNull();
  });

  it('closes the confirmation after a failed close and lets the searcher choose again', async () => {
    failClose(500, 'INTERNAL_ERROR');
    await tryClose();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'כן, סגור את ה-SOS' })).toBeNull();
    expect(screen.getByRole('button', { name: 'סגור SOS…' })).toBeInTheDocument();
  });

  it('collapses the confirmation again when a second close attempt fails', async () => {
    failClose(500, 'INTERNAL_ERROR');
    await tryClose();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'סגור SOS…' }));
    fireEvent.click(screen.getByRole('button', { name: 'כן, סגור את ה-SOS' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'כן, סגור את ה-SOS' })).toBeNull());
    expect(screen.getByRole('button', { name: 'סגור SOS…' })).toBeInTheDocument();
  });

  it.each([
    ['PARTICIPATION_ENDED', 409],
    ['FORBIDDEN', 403],
  ])('offers no retry when closing fails with %s', async (code, status) => {
    failClose(status, code);
    await tryClose();
    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'סגור SOS…' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'כן, סגור את ה-SOS' })).toBeNull();
  });

  it('words the forbidden close for the searcher who sent the SOS', async () => {
    failClose(403, 'FORBIDDEN');
    await tryClose();
    expect(await screen.findByRole('alert')).toHaveTextContent('פנה למנהל');
  });

  it('asks to check the connection when closing fails with no connection', async () => {
    failClose(500, 'INTERNAL_ERROR');
    fetchMock.mockImplementation(async (url: string, init?: { method?: string }) => {
      if (String(url).endsWith('/close')) throw new TypeError('Network request failed');
      return String(url).endsWith('/sos') && init?.method !== 'POST' ? json(existing) : json([]);
    });
    await tryClose();
    expect(await screen.findByRole('alert')).toHaveTextContent(/בדוק את החיבור/);
  });
});

describe('SosScreen active state', () => {
  it('keeps the active title right to left although it starts with a Latin word', async () => {
    existing = [makeSos()];
    view();
    expect(await screen.findByRole('heading')).toHaveTextContent(/^\u200FSOS פעיל$/);
  });

  it('orders the calls before closing, and keeps them while asking to confirm', async () => {
    existing = [makeSos()];
    client.setQueryData(missionKeys.mission(MISSION_ID), makeMissionOf('+972501234567'));
    view();
    const close = await screen.findByRole('button', { name: 'סגור SOS…' });
    const commander = screen.getByRole('button', { name: 'התקשר למנהל' });
    expect(commander.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText(/^הופעל/)).toBeInTheDocument();
    fireEvent.click(close);
    expect(screen.getByRole('button', { name: 'התקשר למנהל' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /חירום 100/ })).toBeInTheDocument();
  });

  it('shows the active SOS the searcher already has when the screen opens', async () => {
    existing = [makeSos({ message: 'פגיעה בקרסול' })];
    view();
    expect(await screen.findByLabelText('SOS פעיל')).toBeInTheDocument();
    expect(screen.getByText(/פגיעה בקרסול/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /הפעל SOS/ })).toBeNull();
  });

  it('ignores an SOS sent to the searcher by someone else', async () => {
    existing = [makeSos({ sender: { ...makeSos().sender, participantId: '00000000-0000-4000-8000-0000000000ff' } })];
    view();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(sosButton()).toBeInTheDocument();
  });

  it('closes the SOS only after a confirmation and returns to activation', async () => {
    existing = [makeSos()];
    fetchMock.mockImplementation(async (url: string, init?: { method?: string }) =>
      String(url).endsWith('/close')
        ? json(closedBySelf)
        : String(url).endsWith('/sos') && init?.method !== 'POST'
          ? json(existing)
          : json([]),
    );
    const closedBySelf = makeSos({
      status: 'closed',
      closedAt: '2026-10-03T17:10:00.000Z',
      closedBy: { role: 'searcher', name: 'דנה כהן' },
    });
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'סגור SOS…' }));
    expect(posts('/close')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'השאר פעיל' }));
    expect(screen.getByRole('button', { name: 'סגור SOS…' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'סגור SOS…' }));
    fireEvent.click(screen.getByRole('button', { name: 'כן, סגור את ה-SOS' }));
    expect(await screen.findByRole('button', { name: /הפעל SOS/ })).toBeInTheDocument();
    expect(posts('/close')).toHaveLength(1);
    expect(screen.getByText(/בוטל על ידך/)).toBeInTheDocument();
  });

  it('shows only the confirmation while closing, so its buttons are not pushed below the emergency calls', async () => {
    existing = [makeSos({ message: 'פצוע' })];
    fetchMock.mockImplementation(async (url: string, init?: { method?: string }) =>
      String(url).endsWith('/sos') && init?.method !== 'POST' ? json(existing) : json([]),
    );
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'סגור SOS…' }));
    expect(screen.getByRole('button', { name: 'כן, סגור את ה-SOS' })).toBeInTheDocument();
    expect(screen.queryByText(/פצוע/)).toBeNull();
    expect(screen.queryByLabelText('SOS פעיל')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'השאר פעיל' }));
    expect(screen.getByText(/פצוע/)).toBeInTheDocument();
    expect(screen.getByLabelText('SOS פעיל')).toBeInTheDocument();
  });

  it('answers the confirm press at once with a live note while the close is in flight', async () => {
    existing = [makeSos()];
    fetchMock.mockImplementation((url: string, init?: { method?: string }) =>
      String(url).endsWith('/close')
        ? new Promise(() => undefined)
        : Promise.resolve(String(url).endsWith('/sos') && init?.method !== 'POST' ? json(existing) : json([])),
    );
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'סגור SOS…' }));
    fireEvent.click(screen.getByRole('button', { name: 'כן, סגור את ה-SOS' }));
    expect(await screen.findByText('סוגר את ה-SOS ומעדכן את המקבלים…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'סוגר…' })).toBeDisabled();
  });

  it('keeps the SOS active and says so when closing fails', async () => {
    existing = [makeSos()];
    fetchMock.mockImplementation(async (url: string, init?: { method?: string }) =>
      String(url).endsWith('/close')
        ? json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, 500)
        : String(url).endsWith('/sos') && init?.method !== 'POST'
          ? json(existing)
          : json([]),
    );
    view();
    fireEvent.click(await screen.findByRole('button', { name: 'סגור SOS…' }));
    fireEvent.click(screen.getByRole('button', { name: 'כן, סגור את ה-SOS' }));
    expect(await screen.findByText(/הסגירה לא הצליחה/)).toBeInTheDocument();
    expect(screen.getByLabelText('SOS פעיל')).toBeInTheDocument();
  });

  it('returns to activation with a note when the commander closes it (realtime)', async () => {
    existing = [makeSos()];
    view();
    await screen.findByLabelText('SOS פעיל');
    act(() => client.setQueryData(missionKeys.sos(MISSION_ID), [closedByCommander]));
    expect(await screen.findByText(/נסגר על ידי המנהל/)).toBeInTheDocument();
    expect(sosButton()).toBeInTheDocument();
  });
});

// The server got the SOS but its answer was lost on the way back (#1178).
describe('SosScreen after a lost answer', () => {
  const loseAnswer = () =>
    fetchMock.mockImplementation(async (url: string, init?: { method?: string }) => {
      if (String(url).endsWith('/sos') && init?.method === 'POST') throw new TypeError('Network request failed');
      return json(String(url).endsWith('/sos') ? existing : []);
    });
  const failSend = async () => {
    loseAnswer();
    view();
    await waitFor(() => expect(client.getQueryData(missionKeys.sos(MISSION_ID))).toBeDefined());
    hold(SOS_HOLD_MS);
    await screen.findByText('ה-SOS לא נמסר');
    fireEvent.mouseUp(sosButton());
  };
  const arrives = (sos: object) => act(() => client.setQueryData(missionKeys.sos(MISSION_ID), [sos, ...existing]));
  const newId = '00000000-0000-4000-8000-0000000005a2';

  it('drops the not-delivered card when that SOS shows up already closed by the commander', async () => {
    await failSend();
    arrives(closedByCommander);
    expect(await screen.findByText(/נסגר על ידי המנהל/)).toBeInTheDocument();
    expect(screen.queryByText('ה-SOS לא נמסר')).toBeNull();
    expect(screen.queryByText('החזק לניסיון נוסף')).toBeNull();
  });

  it('drops the not-delivered card when that SOS shows up active, and does not bring it back once closed', async () => {
    await failSend();
    arrives(makeSos());
    await screen.findByLabelText('SOS פעיל');
    arrives(closedByCommander);
    expect(await screen.findByText(/נסגר על ידי המנהל/)).toBeInTheDocument();
    expect(screen.queryByText('ה-SOS לא נמסר')).toBeNull();
  });

  it('keeps the not-delivered card when only an older SOS of the searcher is there', async () => {
    existing = [closedByCommander];
    await failSend();
    act(() => client.setQueryData(missionKeys.sos(MISSION_ID), [{ ...closedByCommander }]));
    expect(screen.getByText('ה-SOS לא נמסר')).toBeInTheDocument();
  });

  it('drops it for a new SOS although an older one was there', async () => {
    existing = [closedByCommander];
    await failSend();
    arrives({ ...closedByCommander, id: newId });
    await waitFor(() => expect(screen.queryByText('ה-SOS לא נמסר')).toBeNull());
  });

  it('keeps the card of a retry that failed when the SOS of the first try shows up closed', async () => {
    await failSend();
    hold(SOS_HOLD_MS);
    await waitFor(() => expect(posts('/sos')).toHaveLength(2));
    await screen.findByText('ה-SOS לא נמסר');
    arrives(closedByCommander);
    expect(await screen.findByText(/נסגר על ידי המנהל/)).toBeInTheDocument();
    expect(screen.getByText('ה-SOS לא נמסר')).toBeInTheDocument();
  });

  it('still knows about the earlier try after the screen was left and opened again', async () => {
    loseAnswer();
    const first = view();
    await waitFor(() => expect(client.getQueryData(missionKeys.sos(MISSION_ID))).toBeDefined());
    hold(SOS_HOLD_MS);
    await screen.findByText('ה-SOS לא נמסר');
    first.unmount();
    view();
    // Still said on return, and the title no longer says it was sent (#1209).
    expect(screen.getByText('ה-SOS לא נמסר')).toBeInTheDocument();
    expect(screen.queryByText(/נשלח למנהל/)).toBeNull();
    hold(SOS_HOLD_MS);
    await waitFor(() => expect(posts('/sos')).toHaveLength(2));
    await screen.findByText('ה-SOS לא נמסר');
    arrives(closedByCommander);
    expect(await screen.findByText(/נסגר על ידי המנהל/)).toBeInTheDocument();
    expect(screen.getByText('ה-SOS לא נמסר')).toBeInTheDocument();
  });

  // With no list at send time a closed SOS may be an old one: the clocks of phone and server are not compared.
  it('keeps the card when the list was not read at send time and a closed SOS loads', async () => {
    fetchMock.mockImplementation(async () => {
      throw new TypeError('Network request failed');
    });
    view();
    hold(SOS_HOLD_MS);
    await screen.findByText('ה-SOS לא נמסר');
    arrives({ ...closedByCommander, activatedAt: new Date(Date.now() + 60_000).toISOString() });
    expect(await screen.findByText(/נסגר על ידי המנהל/)).toBeInTheDocument();
    expect(screen.getByText('ה-SOS לא נמסר')).toBeInTheDocument();
  });
});

describe('SosScreen calls (UC-F14, decision 79)', () => {
  it('shows the commander and emergency call buttons together, before and after an SOS, and both open the dialer', async () => {
    const open = vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    client.setQueryData(missionKeys.mission(MISSION_ID), makeMissionOf('+972501234567'));
    view();
    fireEvent.click(screen.getByRole('button', { name: 'התקשר למנהל' }));
    expect(open).toHaveBeenLastCalledWith('tel:+972501234567');
    fireEvent.click(screen.getByRole('button', { name: /חירום 100/ }));
    expect(open).toHaveBeenLastCalledWith('tel:100');

    hold(SOS_HOLD_MS);
    await screen.findByLabelText('SOS פעיל');
    expect(screen.getByRole('button', { name: 'התקשר למנהל' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /חירום 100/ })).toBeInTheDocument();
  });

  it('keeps the emergency call and omits the commander call while the commander has no phone', () => {
    client.setQueryData(missionKeys.mission(MISSION_ID), makeMissionOf(null));
    view();
    expect(screen.getByRole('button', { name: /חירום 100/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'התקשר למנהל' })).not.toBeInTheDocument();
  });

  it('says the emergency call did not open when the dialer is missing', async () => {
    vi.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no dialer'));
    view();
    fireEvent.click(screen.getByRole('button', { name: /חירום 100/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('לא ניתן לפתוח את החייגן');
  });
});
