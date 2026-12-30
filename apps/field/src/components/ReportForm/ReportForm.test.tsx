import { themes } from '@trace/design';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportForm } from '.';
import { pending } from '../../outbox';
import { usePreferences } from '../../state/preferences';
import { useSession } from '../../state/session';
import { effectsFlushed } from '../../test/effectsFlushed';
import { TestProviders } from '../../test/providers';
import { PendingReports } from '../PendingReports';

const platform = vi.hoisted(() => ({ OS: 'ios' }));
const network = vi.hoisted(() => ({
  state: { isConnected: true, isInternetReachable: true } as { isConnected: boolean; isInternetReachable: boolean },
  listeners: new Set<(state: object) => void>(),
}));
const camera = vi.hoisted(() => ({
  permission: { granted: false, canAskAgain: false },
  request: vi.fn(),
  take: vi.fn(),
}));
// The bar about the searcher's SOS has its own tests; here it would only add its requests.
vi.mock('../ActiveSosBar', () => ({ ActiveSosBar: () => null }));
vi.mock('react-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  Platform: {
    get OS() {
      return platform.OS;
    },
    select: (o: Record<string, unknown>) => o.ios ?? o.default,
  },
}));
vi.mock('expo-network', () => ({
  getNetworkStateAsync: vi.fn(async () => network.state),
  addNetworkStateListener: (listener: (state: object) => void) => {
    network.listeners.add(listener);
    return { remove: () => network.listeners.delete(listener) };
  },
}));
vi.mock('../SosButton', () => ({ SosButton: () => <button type="button">SOS</button> }));
vi.mock('expo-task-manager', () => ({ defineTask: vi.fn() }));
vi.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  getForegroundPermissionsAsync: vi.fn(async () => ({ granted: true })),
  requestForegroundPermissionsAsync: vi.fn(async () => ({ granted: true })),
  getCurrentPositionAsync: vi.fn(async () => ({
    coords: { latitude: 31.7412, longitude: 35.0139, accuracy: 6 },
    timestamp: Date.UTC(2026, 9, 3, 13, 58),
  })),
  hasServicesEnabledAsync: vi.fn(async () => false),
}));
vi.mock('expo-image-picker', () => ({
  useCameraPermissions: () => [camera.permission, camera.request],
  launchCameraAsync: vi.fn(),
}));
vi.mock('../../reports/photo', () => ({ takeReportPhoto: camera.take, isCameraAvailable: async () => true }));

const missionId = '00000000-0000-4000-8000-000000000001';
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const saved = (body: Record<string, unknown>) => ({
  ...body,
  missionId,
  polygonId: null,
  status: 'new',
  reportedBy: { role: 'searcher', name: 'דנה', callsign: 4 },
  hasPhoto: false,
  photoUrl: null,
  createdAt: '2026-10-03T10:02:00.000Z',
});
/** A server that saves what it is sent; the calls are recorded. */
const stubServer = () => {
  const fetch = vi.fn(async (_url: string, init: RequestInit) =>
    typeof init.body === 'string' ? json(201, saved(JSON.parse(init.body))) : json(200, saved({})),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

const setup = (props: { onDone?: () => void; onCancel?: () => void; polygonName?: string | null } = {}) => {
  const onDone = props.onDone ?? vi.fn();
  render(
    <TestProviders>
      <ReportForm
        missionId={missionId}
        polygonName={props.polygonName ?? null}
        onCancel={props.onCancel ?? vi.fn()}
        onDone={onDone}
      />
      <PendingReports missionId={missionId} />
    </TestProviders>,
  );
  return { onDone };
};
const send = () => screen.getByRole('button', { name: 'שלח דיווח' });
/**
 * The button that leads back to the map once the report left the form. It must be a new button, not the send button
 * relabelled: react-native-web applies a reused button's new press handler only after the screen is painted, so a
 * fast press could still find it disabled (#201).
 */
const backToMap = (sendButton: HTMLElement) => {
  const back = screen.getByRole('button', { name: 'חזרה למפה' });
  expect(back).not.toBe(sendButton);
  return back;
};
const ready = async () => {
  await waitFor(() => expect(send()).not.toHaveAttribute('aria-disabled', 'true'));
  await effectsFlushed();
};
const fill = (type = 'מפגע', text = 'מדרון חלק') => {
  fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${type}`) }));
  fireEvent.change(screen.getByLabelText('מה ראית?'), { target: { value: text } });
};

beforeEach(() => {
  platform.OS = 'ios';
  network.state = { isConnected: true, isInternetReachable: true };
  network.listeners.clear();
  camera.permission = { granted: false, canAskAgain: false };
  camera.request.mockReset();
  camera.take.mockReset();
  usePreferences.setState(usePreferences.getInitialState());
  useSession.setState({ ...useSession.getInitialState(), token: 't1', missionId });
});
afterEach(() => vi.unstubAllGlobals());

describe('ReportForm', () => {
  it('shows the category, the photo, the details and the location under the polygon’s name', async () => {
    setup({ polygonName: 'פוליגון A' });
    expect(screen.getByRole('heading', { name: 'דיווח שטח' })).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: 'קטגוריה' })).toBeInTheDocument();
    expect(screen.getByLabelText('מה ראית?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'צלם תמונה' })).toBeInTheDocument();
    expect(screen.getByText('\u2068פוליגון A\u2069, המיקום והשעה מצורפים')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'SOS' })).toBeInTheDocument();
    await ready();
    expect(screen.getByText(/דיוק 6 מ׳/)).toBeInTheDocument();
  });

  it('cancels', async () => {
    const onCancel = vi.fn();
    setup({ onCancel });
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(onCancel).toHaveBeenCalledOnce();
    await ready();
  });

  it('asks before throwing away a chosen category', async () => {
    const onCancel = vi.fn();
    setup({ onCancel });
    fireEvent.click(screen.getByRole('radio', { name: /מפגע/ }));
    fireEvent.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(screen.getByText('לבטל ולמחוק את מה שנכתב?')).toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();
    await ready();
  });

  it('keeps send disabled while locating', () => {
    setup();
    expect(screen.getByText('מאתר מיקום…')).toBeInTheDocument();
    expect(send()).toHaveAttribute('aria-disabled', 'true');
  });

  it('asks for a category and for details, and saves nothing', async () => {
    const fetch = stubServer();
    setup();
    await ready();

    fireEvent.click(send());
    expect(await screen.findByText('יש לבחור קטגוריה.')).toBeInTheDocument();
    expect(screen.getByText('יש לתאר מה נצפה.')).toBeInTheDocument();
    expect(await pending()).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('drops each message as soon as its field is filled', async () => {
    setup();
    await ready();

    fireEvent.click(send());
    expect(await screen.findByText('יש לבחור קטגוריה.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'כללי' }));
    expect(screen.queryByText('יש לבחור קטגוריה.')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('מה ראית?'), { target: { value: 'ראיתי משהו' } });
    expect(screen.queryByText('יש לתאר מה נצפה.')).not.toBeInTheDocument();
  });

  it('sends the report online and finishes without a warning', async () => {
    const fetch = stubServer();
    const { onDone } = setup();
    await ready();
    fill();
    fireEvent.click(send());

    await screen.findByText('המנהל קיבל את הדיווח');
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה למפה' }));
    expect(onDone).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.test/api/missions/${missionId}/reports`);
    expect(JSON.parse(init.body as string)).toMatchObject({
      type: 'hazard',
      text: 'מדרון חלק',
      position: { type: 'Point', coordinates: [35.0139, 31.7412] },
      accuracy: 6,
    });
    expect(screen.queryByText(/לא הגיע|לא התקבל/)).toBeNull();
    expect(await pending()).toEqual([]);
  });

  it('in airplane mode keeps the report as waiting, and sends it when the connection is back', async () => {
    network.state = { isConnected: false, isInternetReachable: false };
    const fetch = stubServer();
    const { onDone } = setup();
    await ready();
    fill();
    const sendButton = send();
    fireEvent.click(sendButton);

    expect(await screen.findByText(/אין חיבור\. הדיווח נשמר בטלפון ויישלח אוטומטית/)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(backToMap(sendButton));
    expect(onDone).toHaveBeenCalledOnce();
    expect(fetch).not.toHaveBeenCalled();
    expect(await screen.findByText('דיווח ממתין לשליחה')).toBeInTheDocument();
    expect((await pending()).map((item) => item.kind)).toEqual(['report']);

    // The connection comes back: the outbox sync that the app runs sends it.
    const { useOutboxSync } = await import('../../tracking');
    renderHook(() => useOutboxSync());
    network.state = { isConnected: true, isInternetReachable: true };
    await act(async () => network.listeners.forEach((listener) => listener(network.state)));

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    expect(fetch.mock.calls[0]?.[0]).toBe(`https://api.test/api/missions/${missionId}/reports`);
    await waitFor(() => expect(screen.queryByText('דיווח ממתין לשליחה')).toBeNull());
    expect(await pending()).toEqual([]);
  });

  it('warns clearly when "הנעדר אותר" could not be sent, and goes back to the map from there', async () => {
    network.state = { isConnected: false, isInternetReachable: false };
    stubServer();
    const { onDone } = setup();
    await ready();
    fill('הנעדר אותר', 'נמצא ליד העץ');
    const sendButton = send();
    fireEvent.click(sendButton);

    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent('לא הגיע למנהל');
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(backToMap(sendButton));
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('warns that the report was not accepted when the mission ended, and never calls it sent', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(409, { error: { code: 'MISSION_ENDED', message: 'ended' } })),
    );
    const { onDone } = setup();
    await ready();
    fill('הנעדר אותר', 'נמצא ליד העץ');
    const sendButton = send();
    fireEvent.click(sendButton);

    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent('לא התקבל');
    expect(warning).toHaveTextContent('הנעדר אותר');
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.queryByText('דיווח ממתין לשליחה')).toBeNull();
    fireEvent.click(backToMap(sendButton));
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('sends the report without a photo when the camera is not allowed', async () => {
    const fetch = stubServer();
    const { onDone } = setup();
    await ready();
    expect(screen.getByText('אין הרשאה למצלמה. אפשר לשלוח בלי תמונה.')).toBeInTheDocument();
    fill();
    fireEvent.click(send());

    await screen.findByText('המנהל קיבל את הדיווח');
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה למפה' }));
    expect(onDone).toHaveBeenCalledOnce();
    expect(fetch.mock.calls.map((call) => (call[1] as RequestInit).method)).toEqual(['POST']);
    expect(camera.take).not.toHaveBeenCalled();
  });

  it('sends the report and then its photo', async () => {
    camera.permission = { granted: true, canAskAgain: true };
    camera.take.mockResolvedValue({ uri: 'file:///small.jpg', base64: btoa('JPEG') });
    const fetch = stubServer();
    const { onDone } = setup();
    await ready();
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'צלם תמונה' }));
    expect(await screen.findByText('תמונה מצורפת')).toBeInTheDocument();
    expect(screen.getByLabelText('תצוגה מקדימה של התמונה המצורפת')).toBeInTheDocument();
    fireEvent.click(send());

    await screen.findByText('המנהל קיבל את הדיווח');
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה למפה' }));
    expect(onDone).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(fetch.mock.calls.map((call) => (call[1] as RequestInit).method)).toEqual(['POST', 'PUT']),
    );
    expect(fetch.mock.calls[1]?.[0]).toMatch(/\/reports\/[0-9a-f-]+\/photo$/);
  });

  it('disables cancel while the report is being sent', async () => {
    let release: (response: Response) => void = () => undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (release = resolve))),
    );
    const onCancel = vi.fn();
    setup({ onCancel });
    await ready();
    fill();
    fireEvent.click(send());

    const cancel = await screen.findByRole('button', { name: 'ביטול' });
    expect(cancel).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(cancel);
    expect(onCancel).not.toHaveBeenCalled();
    release(json(201, saved({})));
  });

  it('does not say the connection is down for a "הנעדר אותר" report the server did not take', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(500, { error: { code: 'INTERNAL_ERROR', message: 'boom' } })),
    );
    setup();
    await ready();
    fill('הנעדר אותר', 'נמצא ליד העץ');
    fireEvent.click(send());

    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent('ייתכן שהמנהל עדיין לא יודע עליו');
    expect(warning).toHaveTextContent('השרת לא אישר');
    expect(warning).not.toHaveTextContent('אין חיבור');
  });

  it('says the server refused a report it rejected as invalid, not that the mission ended', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(400, { error: { code: 'VALIDATION_ERROR', message: 'bad' } })),
    );
    const { onDone } = setup();
    await ready();
    fill();
    fireEvent.click(send());

    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent('השרת דחה');
    expect(warning).not.toHaveTextContent('הפעילות הסתיימה');
    expect(onDone).not.toHaveBeenCalled();
  });

  it('says the server refused a "הנעדר אותר" report it rejected as invalid', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(400, { error: { code: 'VALIDATION_ERROR', message: 'bad' } })),
    );
    const { onDone } = setup();
    await ready();
    fill('הנעדר אותר', 'נמצא ליד העץ');
    fireEvent.click(send());

    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent('השרת דחה');
    expect(warning).toHaveTextContent('המנהל לא קיבל');
    expect(onDone).not.toHaveBeenCalled();
  });

  it('says a normal report is kept for a retry after a server error, without a warning', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(500, { error: { code: 'INTERNAL_ERROR', message: 'boom' } })),
    );
    const { onDone } = setup();
    await ready();
    fill();
    fireEvent.click(send());

    expect(await screen.findByText(/השרת לא קיבל את הדיווח\. הוא נשמר בטלפון/)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).not.toHaveTextContent('לא הגיע למנהל');
    expect((await pending()).map((item) => item.kind)).toEqual(['report']);
  });

  it('saves one report when send is pressed twice', async () => {
    const fetch = stubServer();
    const { onDone } = setup();
    await ready();
    fill();
    const button = send();
    fireEvent.click(button);
    fireEvent.click(button);

    await screen.findByText('המנהל קיבל את הדיווח');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('tells the searcher when the report could not be saved on the phone, and keeps the form', async () => {
    const outbox = await import('../../outbox');
    vi.spyOn(outbox, 'enqueue').mockRejectedValueOnce(new Error('disk full'));
    const { onDone } = setup();
    await ready();
    fill();
    fireEvent.click(send());

    expect(await screen.findByText('לא ניתן לשמור את הדיווח במכשיר. אפשר לנסות שוב.')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByLabelText('מה ראית?')).toHaveValue('מדרון חלק');
  });

  it.each(['night', 'day'] as const)('uses the %s theme for the chosen category', async (id) => {
    usePreferences.setState({ themePreference: id });
    setup();
    await ready();
    fireEvent.click(screen.getByRole('radio', { name: 'מפגע' }));
    expect(screen.getByRole('radio', { name: 'מפגע' })).toHaveStyle({ borderColor: themes[id].color.accent });
  });

  it.each(['night', 'day'] as const)('uses the %s warning border for the "located" warning', async (id) => {
    usePreferences.setState({ themePreference: id });
    network.state = { isConnected: false, isInternetReachable: false };
    setup();
    await ready();
    fill('הנעדר אותר', 'נמצא');
    fireEvent.click(send());
    expect(await screen.findByRole('alert')).toHaveStyle({ borderColor: themes[id].color.warning });
  });
});

describe('after a report was sent', () => {
  it('starts an empty report with "דיווח נוסף"', async () => {
    stubServer();
    const { onDone } = setup();
    await ready();
    fill();
    fireEvent.click(send());

    fireEvent.click(await screen.findByRole('button', { name: 'דיווח נוסף' }));
    expect(screen.getByLabelText('מה ראית?')).toHaveValue('');
    expect(screen.getByRole('radio', { name: 'מפגע' })).toHaveAttribute('aria-checked', 'false');
    expect(onDone).not.toHaveBeenCalled();
    await ready();
  });

  it('offers no other report when the server says the activity ended', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(409, { error: { code: 'MISSION_ENDED', message: 'ended' } })),
    );
    setup();
    await ready();
    fill();
    fireEvent.click(send());

    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'דיווח נוסף' })).toBeNull();
  });
});

describe('without a position', () => {
  it('keeps send disabled and says why', async () => {
    const location = await import('expo-location');
    vi.mocked(location.getCurrentPositionAsync).mockRejectedValueOnce(new Error('no gps'));
    setup();
    expect(await screen.findByText('אין מיקום GPS. יש להפעיל את שירותי המיקום בטלפון כדי לשלוח.')).toBeInTheDocument();
    expect(send()).toHaveAttribute('aria-disabled', 'true');
  });
});
