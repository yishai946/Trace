import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageCard } from '.';
import { confirmCritical, useCriticalAcks } from '../../messages/criticalAck';
import { missionKeys } from '../../mission/queries';
import { makeCritical, makeMessage } from '../../messages/fixtures';
import { usePreferences } from '../../state/preferences';
import { useSession } from '../../state/session';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { TestProviders } from '../../test/providers';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

let client: QueryClient;
let fetchMock: ReturnType<typeof vi.fn>;
const bodies = () => fetchMock.mock.calls.map(([, init]) => init?.body);

function show(message: ReturnType<typeof makeMessage>, answer: () => Response = () => json(message)) {
  client.setQueryData(missionKeys.messages(MISSION_ID), [message]);
  fetchMock = vi.fn(async () => answer());
  vi.stubGlobal('fetch', fetchMock);
  return render(
    <TestProviders client={client}>
      <MessageCard message={message} />
    </TestProviders>,
  );
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  useCriticalAcks.setState(useCriticalAcks.getInitialState());
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't1',
    restored: true,
    missionId: MISSION_ID,
    participation: assigned,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  usePreferences.setState(usePreferences.getInitialState());
});

describe('MessageCard', () => {
  it('shows the target and who sent it, and when', () => {
    show(makeMessage({ target: { kind: 'mission' } }));

    expect(screen.getByText('\u206616:55\u2069')).toBeInTheDocument();
    expect(screen.getByText('\u2068ישי\u2069, מנהל מסע · כלל המסע')).toBeInTheDocument();
  });

  it('names the polygons of a polygon message, and calls a personal message personal', () => {
    const { unmount } = show(
      makeMessage({ target: { kind: 'polygons', polygons: [{ name: 'פוליגון A' }, { name: 'פוליגון B' }] } }),
    );
    expect(screen.getByText(/פוליגון A, פוליגון B$/)).toBeInTheDocument();
    unmount();
    show(makeMessage({ target: { kind: 'searcher' } }));
    expect(screen.getByText(/אישי$/)).toBeInTheDocument();
  });

  it('says a critical message waits for a confirmation, and gives a normal one no urgency badge', () => {
    const { unmount } = show(makeCritical());
    expect(screen.getByText(/דחופה לאישור$/)).toBeInTheDocument();
    unmount();
    show(makeMessage());
    expect(screen.queryByText('רגילה')).toBeNull();
    expect(screen.queryByText(/דחופה לאישור/)).toBeNull();
  });

  it('opens an unread normal message and reports it read', async () => {
    const message = makeMessage();
    show(message, () => json({ ...message, status: 'read', readAt: '2026-10-03T17:00:00.000Z' }));
    expect(screen.getByText('חדשה')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'פתח הודעה רגילה' }));
    await waitFor(() => expect(bodies()).toEqual([JSON.stringify({ receipt: 'read' })]));
  });

  it('ignores a second tap while the first report is on its way', async () => {
    show(makeMessage());
    fetchMock.mockImplementation(() => new Promise(() => undefined));
    const open = screen.getByRole('button', { name: 'פתח הודעה רגילה' });
    fireEvent.click(open);
    await act(async () => undefined);
    fireEvent.click(open);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends one report for two taps before the screen updates', async () => {
    show(makeMessage());
    fetchMock.mockImplementation(() => new Promise(() => undefined));
    const open = screen.getByRole('button', { name: 'פתח הודעה רגילה' });
    fireEvent.click(open);
    fireEvent.click(open);
    await act(async () => undefined);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('has no "קראתי ומאשר" on a normal or important message', () => {
    show(makeMessage({ urgency: 'important' }));
    expect(screen.queryByRole('button', { name: 'קראתי ומאשר' })).toBeNull();
    expect(screen.getByText('חשובה')).toBeInTheDocument();
  });

  it('a read normal message shows when it was read and cannot be opened again', () => {
    show(makeMessage({ status: 'read', readAt: '2026-10-03T17:00:00.000Z' }));
    expect(screen.getByText(/נקראה/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /פתח הודעה/ })).toBeNull();
  });

  it('shows "קראתי ומאשר" on a critical message and reports it acknowledged', async () => {
    const message = makeCritical();
    show(message, () => json({ ...message, status: 'acknowledged', acknowledgedAt: '2026-10-03T17:00:00.000Z' }));
    expect(screen.getByText('קריטית')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'קראתי ומאשר' }));
    await waitFor(() => expect(bodies()).toEqual([JSON.stringify({ receipt: 'acknowledged' })]));
  });

  it('a critical message already acknowledged has no button and says so', () => {
    show(
      makeCritical({
        status: 'acknowledged',
        readAt: '2026-10-03T17:00:00.000Z',
        acknowledgedAt: '2026-10-03T17:01:00.000Z',
      }),
    );
    expect(screen.queryByRole('button', { name: 'קראתי ומאשר' })).toBeNull();
    expect(screen.getByText(/אושרה/)).toBeInTheDocument();
  });

  it('opening a critical message reports it read, and the button stays until it is acknowledged', async () => {
    const message = makeCritical();
    show(message, () => json({ ...message, status: 'read', readAt: '2026-10-03T17:00:00.000Z' }));
    fireEvent.click(screen.getByRole('button', { name: 'פתח הודעה קריטית' }));
    await waitFor(() => expect(bodies()).toEqual([JSON.stringify({ receipt: 'read' })]));
    expect(screen.getByRole('button', { name: 'קראתי ומאשר' })).toBeInTheDocument();
  });

  it('does not tell the searcher when reading a message failed, and tries again on the next open', async () => {
    show(makeMessage(), () => json({ error: { code: 'INTERNAL', message: 'x' } }, 500));
    fireEvent.click(screen.getByRole('button', { name: 'פתח הודעה רגילה' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'פתח הודעה רגילה' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });
});

describe('MessageCard confirmed and waiting to be sent', () => {
  const offline = () => {
    throw new TypeError('offline');
  };
  const confirm = () => screen.queryByRole('button', { name: 'קראתי ומאשר' });

  it('says the confirmation waits, with no second button, after one given on the full screen', async () => {
    const message = makeCritical();
    show(message, offline);
    await act(async () => confirmCritical(client, message.id));

    expect(confirm()).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('אישרתם. האישור ממתין לשליחה ויישלח כשתהיה קליטה.');
    expect(screen.queryByText(/דחופה לאישור/)).toBeNull();
    // Confirmed, so it is no longer new and has nothing to open.
    expect(screen.queryByText('חדשה')).toBeNull();
    expect(screen.queryByRole('button', { name: /פתח הודעה/ })).toBeNull();
  });

  it('keeps a confirmation given on the card when there is no reception', async () => {
    const message = makeCritical();
    show(message, offline);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'קראתי ומאשר' })));

    expect(confirm()).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('האישור ממתין לשליחה');
    expect(useCriticalAcks.getState().entries[message.id]?.failed).toBe(true);
  });

  it('says it is being sent while the first attempt is on its way', async () => {
    show(makeCritical());
    fetchMock.mockImplementation(() => new Promise(() => undefined));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'קראתי ומאשר' })));

    expect(confirm()).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('שולח את האישור למנהל...');
  });

  it('keeps a confirmation the server refused, to be sent again', async () => {
    show(makeCritical(), () => json({ error: { code: 'INTERNAL', message: 'x' } }, 500));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'קראתי ומאשר' })));

    expect(confirm()).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('האישור ממתין לשליחה');
  });

  it('asks a searcher who signed in after another one to confirm for themselves', () => {
    const message = makeCritical();
    useCriticalAcks.setState({
      entries: { [message.id]: { missionId: MISSION_ID, participantId: 'other', sending: false, failed: true } },
    });
    show(message);

    expect(confirm()).toBeInTheDocument();
    expect(screen.queryByText(/ממתין לשליחה/)).toBeNull();
  });
});

describe('MessageCard urgency styles', () => {
  it.each(['night', 'day'] as const)('tells the three levels apart in %s', (themeId) => {
    usePreferences.setState({ themePreference: themeId });
    const borders = (['normal', 'important', 'critical'] as const).map((urgency) => {
      const { unmount } = show(makeMessage({ urgency, status: 'read' }));
      const card = screen.getByLabelText(/^הודעה /);
      const style = getComputedStyle(card);
      unmount();
      return `${style.borderTopColor} ${style.borderTopWidth}`;
    });
    expect(new Set(borders).size).toBe(3);
    expect(borders[1]).toContain('2px');
    expect(borders[2]).toContain('2px');
  });
});
