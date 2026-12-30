import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CriticalMessage } from '.';
import { useCriticalAcks } from '../../messages/criticalAck';
import { makeCritical, makeMessage, makeMissionOf } from '../../messages/fixtures';
import { missionKeys } from '../../mission/queries';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { makeSos } from '../../sos/fixtures';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const push = vi.fn();
const route = vi.hoisted(() => ({ path: '/map' }));
vi.mock('expo-router', () => ({
  useRouter: () => ({ push }),
  usePathname: () => route.path,
  useGlobalSearchParams: () => ({}),
}));

let client: QueryClient;
const message = makeCritical({ body: 'להפסיק חיפוש ליד הנחל' });
const confirm = () => screen.queryByRole('button', { name: 'קראתי ומאשר' });

beforeEach(() => {
  route.path = '/map';
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(missionKeys.mission(MISSION_ID), makeMissionOf('0501234567'));
  client.setQueryData(missionKeys.sos(MISSION_ID), []);
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  );
  useCriticalAcks.setState(useCriticalAcks.getInitialState());
  useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't1',
    restored: true,
    missionId: MISSION_ID,
    participation: assigned,
  });
});
afterEach(() => vi.unstubAllGlobals());

const show = (messages = [message]) => {
  client.setQueryData(missionKeys.messages(MISSION_ID), messages);
  return render(
    <TestProviders client={client}>
      <CriticalMessage />
    </TestProviders>,
  );
};

describe('CriticalMessage', () => {
  it('shows nothing for messages that ask for no confirmation or already have it', () => {
    show([makeMessage(), makeCritical({ status: 'acknowledged', acknowledgedAt: '2026-10-03T17:00:00.000Z' })]);
    expect(confirm()).toBeNull();
  });

  it('shows the message with its sender, the confirmation, the call and the SOS, and no close', () => {
    show();
    expect(screen.getByRole('heading', { name: 'להפסיק חיפוש ליד הנחל' })).toBeInTheDocument();
    expect(screen.getByText('\u2068ישי\u2069, \u206616:55\u2069')).toBeInTheDocument();
    expect(confirm()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'התקשר למנהל' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^SOS/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'סגור' })).toBeNull();
  });

  it('says that an SOS was not delivered, since it covers the bar (#1222)', () => {
    useUndeliveredSos.setState({ key: assigned.id, failure: 'offline' });
    show();
    fireEvent.click(screen.getByRole('link', { name: /ה-SOS לא נמסר/ }));
    expect(push).toHaveBeenCalledWith('/sos', { dangerouslySingular: true });
  });

  it('reports the message read once it is on the screen', async () => {
    await act(async () => show());
    expect(vi.mocked(fetch).mock.calls.map(([, init]) => init?.body)).toEqual([JSON.stringify({ receipt: 'read' })]);
  });

  it('lets the searcher go on after confirming without reception', async () => {
    show();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'קראתי ומאשר' })));
    expect(confirm()).toBeNull();
    expect(useCriticalAcks.getState().entries[message.id]?.failed).toBe(true);
  });

  it('shows the next one after the newest is confirmed', async () => {
    show([message, makeCritical({ body: 'חוזרים לחניון' })]);
    expect(screen.getByText('ועוד הודעה קריטית אחת אחריה')).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'קראתי ומאשר' })));
    expect(screen.getByRole('heading', { name: 'חוזרים לחניון' })).toBeInTheDocument();
  });

  it('opens SOS over a report form it covers, so "back" returns to it (#1239)', () => {
    route.path = '/report';
    show();
    fireEvent.click(screen.getByRole('button', { name: 'SOS, פתח את מסך החירום' }));
    expect(push).toHaveBeenCalledWith('/sos-over-form', { dangerouslySingular: true });
  });

  it('stays out of the way of the SOS screen over a form too', () => {
    route.path = '/sos-over-form';
    show();
    expect(confirm()).toBeNull();
  });

  it('stays out of the way of the SOS screen', () => {
    route.path = '/sos';
    show();
    expect(confirm()).toBeNull();
  });

  it('does not cover the app while the own SOS is active', () => {
    client.setQueryData(missionKeys.sos(MISSION_ID), [makeSos({ status: 'active' })]);
    show();
    expect(confirm()).toBeNull();
  });

  it('is gone once the activity of the searcher ended', () => {
    useSession.setState({ participation: { ...assigned, status: 'ended' } });
    show();
    expect(confirm()).toBeNull();
  });
});
