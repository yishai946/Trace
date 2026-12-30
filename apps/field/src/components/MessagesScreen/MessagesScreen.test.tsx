import { QueryClient } from '@tanstack/react-query';
import { Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessagesScreen } from '.';
import { useAlerts } from '../../alerts';
import { useCriticalAcks } from '../../messages/criticalAck';
import { useNotificationCenter } from '../../notifications/center';
import { missionKeys } from '../../mission/queries';
import { makeCritical, makeMessage, makeMissionOf } from '../../messages/fixtures';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

// The tab's address, so switching sides re-renders the screen as the router would.
const address = vi.hoisted(() => ({ view: undefined as string | undefined, changed: new Set<() => void>() }));
vi.mock('expo-router', async () => {
  const { useEffect, useSyncExternalStore } = await import('react');
  const subscribe = (listener: () => void) => {
    address.changed.add(listener);
    return () => address.changed.delete(listener);
  };
  return {
    useRouter: () => ({
      push: vi.fn(),
      setParams: ({ view }: { view?: string }) => {
        address.view = view;
        address.changed.forEach((listener) => listener());
      },
    }),
    useLocalSearchParams: () => ({ view: useSyncExternalStore(subscribe, () => address.view) }),
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  };
});

let client: QueryClient;
let fetchMock: ReturnType<typeof vi.fn>;

function show(answer: () => Response | Promise<Response>) {
  fetchMock = vi.fn(async () => answer());
  vi.stubGlobal('fetch', fetchMock);
  return render(
    <TestProviders client={client}>
      <MessagesScreen />
    </TestProviders>,
  );
}

beforeEach(() => {
  address.view = undefined;
  useNotificationCenter.setState(useNotificationCenter.getInitialState());
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  useSession.setState({ ...useSession.getInitialState(), token: 't1', restored: true, missionId: MISSION_ID });
});
afterEach(() => {
  vi.unstubAllGlobals();
  useCriticalAcks.setState(useCriticalAcks.getInitialState());
});

describe('MessagesScreen', () => {
  it('closes the pop-ups of new messages, and leaves the other alerts', () => {
    const alert = (id: string, kind: 'message' | 'lkp') => ({ id, kind, title: 't', text: 'x', href: null });
    useAlerts.setState({ alerts: [alert('message-1', 'message'), alert('lkp', 'lkp'), alert('message-2', 'message')] });
    show(() => new Promise(() => undefined));
    expect(useAlerts.getState().alerts.map((a) => a.id)).toEqual(['lkp']);
  });

  it('raises no message pop-up while it is open, and again after it is left', () => {
    useAlerts.setState(useAlerts.getInitialState());
    const view = show(() => new Promise(() => undefined));
    expect(useAlerts.getState().messagesOpen).toBe(true);
    useAlerts.getState().raise({ id: 'message-3', kind: 'message', title: 't', text: 'x', href: null });
    expect(useAlerts.getState().alerts).toEqual([]);
    view.unmount();
    expect(useAlerts.getState().messagesOpen).toBe(false);
  });

  it('does not count a message confirmed here and still waiting to be sent', () => {
    const message = makeCritical();
    client.setQueryData(missionKeys.messages(MISSION_ID), [message]);
    useSession.setState({ participation: assigned });
    useCriticalAcks.setState({
      entries: { [message.id]: { missionId: MISSION_ID, participantId: assigned.id, sending: false, failed: true } },
    });
    show(() => new Promise(() => undefined));
    expect(screen.queryByText(/מהמנהל \(/)).toBeNull();
    expect(screen.getByText('מהמנהל')).toBeInTheDocument();
  });

  it('says it is loading', () => {
    show(() => new Promise(() => undefined));
    expect(screen.getByRole('status')).toHaveTextContent('טוען הודעות…');
  });

  it('says there are no messages yet', async () => {
    show(() => json([]));
    expect(await screen.findByText('עדיין לא התקבלו הודעות מהמנהל')).toBeInTheDocument();
  });

  it('lists the messages, counts the new ones, and explains that they are one way', async () => {
    show(() =>
      json([makeCritical(), makeMessage(), makeMessage({ status: 'read', readAt: '2026-10-03T16:30:00.000Z' })]),
    );
    expect(await screen.findByRole('radio', { name: 'מהמנהל (2)' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getAllByLabelText(/^הודעה /)).toHaveLength(3);
    expect(screen.getByText("מהמנהל, בלי מענה בצ'אט")).toBeInTheDocument();
  });

  it('shows what waits for a confirmation above newer messages', async () => {
    const older = makeCritical({ sentAt: '2026-10-03T10:00:00.000Z' });
    show(() => json([makeMessage({ sentAt: '2026-10-03T11:00:00.000Z' }), older]));
    await screen.findByLabelText('הודעה קריטית');
    expect(screen.getAllByLabelText(/^הודעה /).map((card) => card.getAttribute('aria-label'))).toEqual([
      'הודעה קריטית',
      'הודעה רגילה',
    ]);
  });

  it('says it could not load and tries again on request', async () => {
    let ok = false;
    show(() => (ok ? json([makeMessage()]) : json({ error: { code: 'INTERNAL', message: 'x' } }, 500)));
    expect(await screen.findByRole('alert')).toHaveTextContent('לא ניתן לטעון את ההודעות');
    ok = true;
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(await screen.findByLabelText('הודעה רגילה')).toBeInTheDocument();
  });

  it('keeps the messages it has when a refresh fails', async () => {
    client.setQueryData(missionKeys.messages(MISSION_ID), [makeMessage()]);
    show(() => json({ error: { code: 'INTERNAL', message: 'x' } }, 500));
    expect(await screen.findByLabelText('הודעה רגילה')).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  });

  it('shows a message that arrived over the connection', async () => {
    show(() => json([]));
    await screen.findByText('עדיין לא התקבלו הודעות מהמנהל');
    client.setQueryData(missionKeys.messages(MISSION_ID), [makeMessage({ body: 'חוזרים לחניון' })]);
    expect(await screen.findByText('חוזרים לחניון')).toBeInTheDocument();
  });

  describe('the alerts side', () => {
    const note = { id: 'lkp', kind: 'lkp' as const, title: 'נקודה חדשה', text: 'x', href: null };

    it('shows the notifications with their count, lets the message pop-ups through and hides the call', async () => {
      useNotificationCenter.getState().add({ ...note, occurredAt: '2026-10-03T16:00:00.000Z' });
      client.setQueryData(missionKeys.mission(MISSION_ID), makeMissionOf('+972501234567'));
      show(() => json([makeMessage()]));
      fireEvent.click(await screen.findByRole('radio', { name: 'התראות (1)' }));
      expect(screen.getByRole('button', { name: /נקודה חדשה/ })).toBeInTheDocument();
      expect(screen.queryByLabelText('הודעה רגילה')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'התקשר למנהל' })).not.toBeInTheDocument();
      expect(useAlerts.getState().messagesOpen).toBe(false);
      fireEvent.click(screen.getByRole('button', { name: 'סמן הכל כנקרא' }));
      expect(screen.getByRole('radio', { name: 'התראות' })).toHaveAttribute('aria-checked', 'true');
    });

    it('opens on the alerts side when the address says so, and goes back to the messages', async () => {
      address.view = 'alerts';
      show(() => json([makeMessage()]));
      expect(screen.getByText('אין התראות במסע הזה עדיין.')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('radio', { name: /^מהמנהל/ }));
      expect(await screen.findByLabelText('הודעה רגילה')).toBeInTheDocument();
    });
  });

  describe('call the commander', () => {
    it('dials the commander from the footer', async () => {
      const open = vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      client.setQueryData(missionKeys.mission(MISSION_ID), makeMissionOf('+972501234567'));
      show(() => json([makeMessage()]));
      fireEvent.click(await screen.findByRole('button', { name: 'התקשר למנהל' }));
      expect(open).toHaveBeenCalledWith('tel:+972501234567');
    });

    it('offers no call when the commander has no phone', async () => {
      client.setQueryData(missionKeys.mission(MISSION_ID), makeMissionOf(null));
      show(() => json([makeMessage()]));
      await screen.findByLabelText('הודעה רגילה');
      expect(screen.queryByRole('button', { name: 'התקשר למנהל' })).not.toBeInTheDocument();
      expect(screen.queryByTestId('screen-footer')).not.toBeInTheDocument();
    });

    it('says the call did not open and keeps the messages', async () => {
      vi.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no dialer'));
      client.setQueryData(missionKeys.mission(MISSION_ID), makeMissionOf('+972501234567'));
      show(() => json([makeMessage()]));
      fireEvent.click(await screen.findByRole('button', { name: 'התקשר למנהל' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('לא ניתן לפתוח את החייגן');
      expect(screen.getByLabelText('הודעה רגילה')).toBeInTheDocument();
    });
  });
});
