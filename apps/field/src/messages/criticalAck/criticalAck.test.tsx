import { QueryClient } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmCritical, RETRY_ACK_MS, useCriticalAcks, useCriticalAckRetry } from '.';
import { useConnectivity } from '../../connectivity';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { useSession } from '../../state/session';
import { makeCritical } from '../fixtures';

const message = makeCritical();
const acknowledged = { ...message, status: 'acknowledged', acknowledgedAt: '2026-10-03T17:00:00.000Z' };
const ok = () =>
  new Response(JSON.stringify(acknowledged), { status: 200, headers: { 'content-type': 'application/json' } });
const offline = () => Promise.reject(new TypeError('offline'));

let client: QueryClient;
let fetchMock: ReturnType<typeof vi.fn>;
const entry = () => useCriticalAcks.getState().entries[message.id];

beforeEach(() => {
  client = new QueryClient();
  fetchMock = vi.fn(offline);
  vi.stubGlobal('fetch', fetchMock);
  useCriticalAcks.setState(useCriticalAcks.getInitialState());
  useConnectivity.setState({ online: null });
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't1',
    restored: true,
    missionId: MISSION_ID,
    participation: assigned,
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('confirmCritical', () => {
  it('counts the message as confirmed at once, and forgets it once the server took it', async () => {
    fetchMock.mockImplementation(async () => ok());
    const sent = confirmCritical(client, message.id);
    expect(entry()).toEqual({ missionId: MISSION_ID, participantId: assigned.id, sending: true, failed: false });
    await sent;
    expect(entry()).toBeUndefined();
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(JSON.stringify({ receipt: 'acknowledged' }));
  });

  it('keeps a confirmation that did not get through, marked as not sent', async () => {
    await confirmCritical(client, message.id);
    expect(entry()).toMatchObject({ sending: false, failed: true });
  });

  it('sends one request while one is on its way', async () => {
    fetchMock.mockImplementation(() => new Promise(() => undefined));
    void confirmCritical(client, message.id);
    void confirmCritical(client, message.id);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('useCriticalAckRetry', () => {
  const mount = () => renderHook(() => useCriticalAckRetry(client));

  it('sends again after a while, until the server took it', async () => {
    vi.useFakeTimers();
    await confirmCritical(client, message.id);
    mount();
    fetchMock.mockImplementation(async () => ok());
    await act(() => vi.advanceTimersByTimeAsync(RETRY_ACK_MS));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(entry()).toBeUndefined();
  });

  it('sends again as soon as the connection is back', async () => {
    await confirmCritical(client, message.id);
    mount();
    fetchMock.mockImplementation(async () => ok());
    await act(async () => useConnectivity.setState({ online: true }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not send the confirmation of another searcher in their name', async () => {
    await confirmCritical(client, message.id);
    useSession.setState({ participation: { ...assigned, id: 'someone-else' } });
    mount();
    await act(async () => useConnectivity.setState({ online: true }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not send the confirmation of another mission', async () => {
    await confirmCritical(client, message.id);
    useSession.setState({ missionId: 'other' });
    mount();
    await act(async () => useConnectivity.setState({ online: true }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
