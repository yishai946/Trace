import { addNetworkStateListener } from 'expo-network';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { z } from 'zod';
import { apiBaseUrl, apiRequest, ApiRequestError } from '../../api';
import { tokenStoreOptions } from '../../state/session/tokenStore';

/**
 * The sessions the searcher signed out of that the server has not ended yet (#1269): only their tokens, which is all
 * the request needs. They are kept apart from the signed-in token and only ever sent to sign-out, so none of them can
 * sign the phone back in. A list, because the next searcher may sign out offline too.
 */
const KEY = 'trace.pending-sign-outs';
const Tokens = z.array(z.string());

async function readPending(): Promise<string[]> {
  const stored = await SecureStore.getItemAsync(KEY, tokenStoreOptions);
  if (!stored) return [];
  try {
    return Tokens.parse(JSON.parse(stored));
  } catch {
    return [];
  }
}

/** One change at a time: two that read the same list would lose one of them. */
let changes: Promise<unknown> = Promise.resolve();

function change(next: (tokens: string[]) => string[]): Promise<void> {
  const done = changes.then(async () => {
    const tokens = next(await readPending());
    if (tokens.length === 0) await SecureStore.deleteItemAsync(KEY, tokenStoreOptions);
    else await SecureStore.setItemAsync(KEY, JSON.stringify(tokens), tokenStoreOptions);
  });
  changes = done.catch(() => undefined);
  return done;
}

const without = (token: string) => (tokens: string[]) => tokens.filter((kept) => kept !== token);

export const rememberSignOut = (token: string) => change((tokens) => [...without(token)(tokens), token]);

/**
 * POST /api/auth/sign-out for that session, which also deletes its push token and no other session's. Forgets it once
 * the server confirms (also for a session that ended meanwhile) or answers 401; anything else waits for a retry.
 */
export async function sendSignOut(token: string): Promise<void> {
  try {
    await apiRequest('/auth/sign-out', { baseUrl: apiBaseUrl, token, method: 'POST', body: {} });
  } catch (error) {
    if (!(error instanceof ApiRequestError && error.status === 401)) return;
  }
  // A device that cannot write now sends it once more later, which does nothing on the server.
  await change(without(token)).catch(() => undefined);
}

export async function retryPendingSignOuts(): Promise<void> {
  const tokens = await readPending().catch(() => []);
  for (const token of tokens) await sendSignOut(token);
}

/** Retries at launch, when the phone gets a connection again and when the app comes to the front. Mount it once. */
export function useSignOutRetry(): void {
  useEffect(() => {
    void retryPendingSignOuts();
    const network = addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) void retryPendingSignOuts();
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void retryPendingSignOuts();
    });
    return () => {
      network.remove();
      appState.remove();
    };
  }, []);
}
