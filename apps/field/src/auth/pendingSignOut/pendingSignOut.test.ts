import { act, renderHook } from '@testing-library/react';
import { AppState } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rememberSignOut, retryPendingSignOuts, sendSignOut, useSignOutRetry } from '.';
import { useSession } from '../../state/session';
import { AFTER_FIRST_UNLOCK, getItemAsync, secureStoreItems, setItemAsync } from '../../test/secureStore';

const listeners = vi.hoisted(() => [] as ((state: { isConnected?: boolean; isInternetReachable?: boolean }) => void)[]);
vi.mock('expo-network', () => ({
  addNetworkStateListener: (listener: (typeof listeners)[number]) => {
    listeners.push(listener);
    return { remove: () => listeners.splice(listeners.indexOf(listener), 1) };
  },
}));

const KEY = 'trace.pending-sign-outs';
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const ok = async () => new Response('{"success":true}', { headers: { 'content-type': 'application/json' } });
const offline = async () => {
  throw new TypeError('Network request failed');
};
const answer = (status: number) => async () =>
  new Response(JSON.stringify({ message: 'x' }), { status, headers: { 'content-type': 'application/json' } });
const signedOutTokens = () => fetchMock.mock.calls.map(([, init]) => new Headers(init.headers).get('authorization'));
const pending = () => JSON.parse(secureStoreItems.get(KEY) ?? '[]') as unknown;

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(ok);
  vi.stubGlobal('fetch', fetchMock);
  useSession.setState(useSession.getInitialState());
});
afterEach(() => vi.unstubAllGlobals());

describe('a sign-out the server has not confirmed', () => {
  it('is kept in the secure store, readable after first unlock', async () => {
    await rememberSignOut('old');
    expect(setItemAsync).toHaveBeenCalledWith(KEY, '["old"]', { keychainAccessible: AFTER_FIRST_UNLOCK });
  });

  it('is sent with its own token, and forgotten once the server confirms', async () => {
    await rememberSignOut('old');
    await sendSignOut('old');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/api/auth/sign-out',
      expect.objectContaining({ method: 'POST', credentials: 'omit' }),
    );
    expect(signedOutTokens()).toEqual(['Bearer old']);
    expect(secureStoreItems.has(KEY)).toBe(false);
  });

  it('stays while offline, and goes out on a later retry', async () => {
    fetchMock.mockImplementation(offline);
    await rememberSignOut('old');
    await sendSignOut('old');
    expect(pending()).toEqual(['old']);

    fetchMock.mockImplementation(ok);
    await retryPendingSignOuts();
    expect(secureStoreItems.has(KEY)).toBe(false);
  });

  it('is forgotten when the session is already gone (401)', async () => {
    fetchMock.mockImplementation(answer(401));
    await rememberSignOut('old');
    await retryPendingSignOuts();
    expect(secureStoreItems.has(KEY)).toBe(false);
  });

  it.each([403, 429, 500])('stays when the server answers %s', async (status) => {
    fetchMock.mockImplementation(answer(status));
    await rememberSignOut('old');
    await retryPendingSignOuts();
    expect(pending()).toEqual(['old']);
  });

  it('survives a restart, without signing the phone back in', async () => {
    secureStoreItems.set(KEY, '["old"]');
    await useSession.getState().restore();
    expect(useSession.getState().token).toBeNull();
    await retryPendingSignOuts();
    expect(signedOutTokens()).toEqual(['Bearer old']);
    expect(useSession.getState().token).toBeNull();
  });

  it('leaves a new sign-in made before the retry as it is', async () => {
    await rememberSignOut('old');
    await useSession.getState().signIn('new');
    await retryPendingSignOuts();
    expect(signedOutTokens()).toEqual(['Bearer old']);
    expect(useSession.getState().token).toBe('new');
    expect(secureStoreItems.get('trace.session-token')).toBe('new');
  });

  it('is kept beside an earlier one, so the next searcher signing out offline loses neither', async () => {
    fetchMock.mockImplementation(offline);
    await Promise.all([rememberSignOut('first'), rememberSignOut('second')]);
    await retryPendingSignOuts();
    expect(pending()).toEqual(['first', 'second']);

    fetchMock.mockImplementation(async (url, init) =>
      new Headers(init.headers).get('authorization') === 'Bearer first' ? ok() : offline(),
    );
    await retryPendingSignOuts();
    expect(pending()).toEqual(['second']);
  });

  it('ignores a stored value that cannot be read', async () => {
    secureStoreItems.set(KEY, 'not json');
    await retryPendingSignOuts();
    expect(fetchMock).not.toHaveBeenCalled();

    getItemAsync.mockRejectedValueOnce(new Error('locked'));
    await expect(retryPendingSignOuts()).resolves.toBeUndefined();
  });
});

describe('useSignOutRetry', () => {
  const kept = async () => {
    fetchMock.mockImplementation(offline);
    await rememberSignOut('old');
  };

  it('retries at launch, when the connection returns and when the app returns to the front', async () => {
    await kept();
    const addEventListener = vi.spyOn(AppState, 'addEventListener');
    const { unmount } = renderHook(() => useSignOutRetry());
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    act(() => listeners.forEach((listener) => listener({ isConnected: false })));
    act(() => listeners.forEach((listener) => listener({ isConnected: true, isInternetReachable: true })));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    fetchMock.mockImplementation(ok);
    const onChange = addEventListener.mock.calls.at(-1)?.[1];
    act(() => onChange?.('active'));
    await vi.waitFor(() => expect(secureStoreItems.has(KEY)).toBe(false));
    expect(fetchMock).toHaveBeenCalledTimes(3);

    unmount();
    expect(listeners).toHaveLength(0);
    addEventListener.mockRestore();
  });
});
