import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AlertBanners } from '.';
import { useAlerts } from '../../alerts';
import { useCriticalAcks } from '../../messages/criticalAck';
import { makeCritical } from '../../messages/fixtures';
import { missionKeys } from '../../mission/queries';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { makeSos } from '../../sos/fixtures';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const push = vi.fn();
const route = vi.hoisted(() => ({ path: '/map', view: undefined as string | undefined }));
vi.mock('expo-router', () => ({
  useRouter: () => ({ push }),
  usePathname: () => route.path,
  useGlobalSearchParams: () => ({ view: route.view }),
}));

let client: QueryClient;
beforeEach(() => {
  push.mockClear();
  route.path = '/map';
  route.view = undefined;
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(missionKeys.messages(MISSION_ID), []);
  client.setQueryData(missionKeys.sos(MISSION_ID), []);
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  );
  useAlerts.setState(useAlerts.getInitialState());
  useCriticalAcks.setState(useCriticalAcks.getInitialState());
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't1',
    restored: true,
    missionId: MISSION_ID,
    participation: assigned,
  });
});
afterEach(() => vi.unstubAllGlobals());

const show = () =>
  render(
    <TestProviders client={client}>
      <AlertBanners />
    </TestProviders>,
  );

describe('AlertBanners', () => {
  it('shows nothing when there is no alert', () => {
    show();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('announces each alert with its title and text', () => {
    useAlerts
      .getState()
      .raise({ id: 'a', kind: 'details', title: 'פרטי הנעדר עודכנו', text: 'עודכן: גיל', href: null });
    show();
    expect(screen.getByRole('alert').textContent).toContain('פרטי הנעדר עודכנו');
    expect(screen.getByRole('alert').textContent).toContain('עודכן: גיל');
  });

  it('opens the messages from the pop-up of a message', () => {
    useAlerts
      .getState()
      .raise({ id: 'm', kind: 'message', title: 'הודעה קריטית מהמנהל', text: 'חוזרים', href: '/messages' });
    show();
    expect(screen.getByRole('alert').textContent).toContain('הודעה קריטית מהמנהל: חוזרים');
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(push).toHaveBeenCalledWith('/messages', { dangerouslySingular: true });
  });

  it('opens the screen of an alert and removes it', () => {
    useAlerts.getState().raise({ id: 'a', kind: 'sos', title: 'SOS', text: 'x', href: '/sos' });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(push).toHaveBeenCalledWith('/sos', { dangerouslySingular: true });
    expect(useAlerts.getState().alerts).toEqual([]);
  });

  it('offers no open button when the alert has no screen, and dismisses it', () => {
    useAlerts.getState().raise({ id: 'b', kind: 'details', title: 'פרטי הנעדר עודכנו', text: 'x', href: null });
    show();
    expect(screen.queryByRole('button', { name: 'פתח' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the open and close buttons inside the alert card', () => {
    useAlerts.getState().raise({ id: 'm', kind: 'message', title: 'הודעה', text: 'x', href: '/messages' });
    show();
    const card = within(screen.getByRole('alert'));
    expect(card.getByRole('button', { name: 'פתח' })).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'סגור' })).toBeInTheDocument();
  });

  it('truncates a long message, which "פתח" shows in full', () => {
    useAlerts.getState().raise({ id: 'm', kind: 'message', title: 'הודעה', text: 'ארוכה', href: '/messages' });
    show();
    expect(getComputedStyle(screen.getByText('הודעה: ארוכה')).getPropertyValue('-webkit-line-clamp')).toBe('2');
  });

  it('never truncates an SOS, which has no other screen', () => {
    useAlerts.getState().raise({ id: 's', kind: 'sos', title: 'SOS', text: 'ארוכה', href: null });
    show();
    expect(getComputedStyle(screen.getByText('SOS: ארוכה')).getPropertyValue('-webkit-line-clamp')).toBe('none');
  });

  it('shows one card, an SOS first, and the next once it is closed', () => {
    const { raise } = useAlerts.getState();
    raise({ id: 's', kind: 'sos', title: 'SOS', text: 'x', href: null });
    raise({ id: 'm', kind: 'message', title: 'הודעה', text: 'y', href: '/messages' });
    show();
    expect(screen.getByRole('alert').textContent).toBe('SOS: xסגורועוד התראה אחת');
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(screen.getByRole('alert').textContent).toBe('הודעה: yפתחסגור');
  });

  it('shows only the SOS of others on the SOS screen', () => {
    route.path = '/sos';
    useAlerts.getState().raise({ id: 'l', kind: 'lkp', title: 'ה-LKP עודכן', text: 'x', href: null });
    show();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('carries the critical message while the own SOS is active, with no way to close it unconfirmed', async () => {
    const message = makeCritical();
    client.setQueryData(missionKeys.messages(MISSION_ID), [message]);
    client.setQueryData(missionKeys.sos(MISSION_ID), [makeSos({ status: 'active' })]);
    useAlerts
      .getState()
      .raise({ id: `message-${message.id}`, kind: 'message', title: 'הודעה', text: 'x', href: '/messages' });
    show();
    expect(screen.getByRole('alert').textContent).toContain('הודעה קריטית מהמנהל: חוזרים לחניון');
    expect(screen.queryByRole('button', { name: 'סגור' })).toBeNull();
    const clamped = screen.getByText('הודעה קריטית מהמנהל: חוזרים לחניון');
    expect(getComputedStyle(clamped).getPropertyValue('-webkit-line-clamp')).toBe('3');
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(push).toHaveBeenCalledWith('/messages', { dangerouslySingular: true });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'קראתי ומאשר' })));
    expect(screen.getByRole('alert').textContent).toContain('עוד לא נשלח');
  });

  it('leaves the critical message to the messages screen while the own SOS is active', () => {
    route.path = '/messages';
    client.setQueryData(missionKeys.messages(MISSION_ID), [makeCritical()]);
    client.setQueryData(missionKeys.sos(MISSION_ID), [makeSos({ status: 'active' })]);
    show();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps carrying the critical message on the alerts side of the messages tab while the own SOS is active', () => {
    route.path = '/messages';
    route.view = 'alerts';
    client.setQueryData(missionKeys.messages(MISSION_ID), [makeCritical()]);
    client.setQueryData(missionKeys.sos(MISSION_ID), [makeSos({ status: 'active' })]);
    show();
    expect(screen.queryByRole('alert')).not.toBeNull();
  });

  it('says that a confirmation did not get through, and can be closed while it is retried', async () => {
    useCriticalAcks.setState({
      entries: { a: { missionId: MISSION_ID, participantId: assigned.id, sending: false, failed: true } },
    });
    show();
    expect(screen.getByRole('alert').textContent).toContain('עוד לא נשלח');
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(useCriticalAcks.getState().entries.a?.failed).toBe(true);
  });

  const unsentOf = (id: string) =>
    useCriticalAcks.setState({
      entries: { [id]: { missionId: MISSION_ID, participantId: assigned.id, sending: false, failed: true } },
    });

  it('leaves an unsent confirmation to its card on the messages screen', () => {
    const message = makeCritical();
    route.path = '/messages';
    client.setQueryData(missionKeys.messages(MISSION_ID), [message]);
    unsentOf(message.id);
    show();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('still says it on the alerts side of the messages tab, which has no message cards', () => {
    const message = makeCritical();
    route.path = '/messages';
    route.view = 'alerts';
    client.setQueryData(missionKeys.messages(MISSION_ID), [message]);
    unsentOf(message.id);
    show();
    expect(screen.getByRole('alert').textContent).toContain('עוד לא נשלח');
  });

  it('still says it on the messages screen when no card there does', () => {
    route.path = '/messages';
    unsentOf('not-listed');
    show();
    expect(screen.getByRole('alert').textContent).toContain('עוד לא נשלח');
  });

  it('keeps the banner closed after a visit to the messages screen', () => {
    const message = makeCritical();
    client.setQueryData(missionKeys.messages(MISSION_ID), [message]);
    unsentOf(message.id);
    const view = show();
    fireEvent.click(screen.getByRole('button', { name: 'סגור' }));
    const goTo = (path: string) => {
      route.path = path;
      view.rerender(
        <TestProviders client={client}>
          <AlertBanners />
        </TestProviders>,
      );
    };
    goTo('/messages');
    goTo('/map');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
