import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { padNumber } from '@trace/domain';
import { PhoneSignIn, SearcherProfile } from '@trace/schemas';
import { useEffect } from 'react';
import { apiBaseUrl, apiRequest, ApiRequestError } from '../api';
import { ltr } from '../i18n/rtl';
import { routes } from '../navigation/routes';
import { forgetPushOnDevice } from '../notifications/pushDevice';
import { useSession } from '../state/session';
import { rememberSignOut, sendSignOut } from './pendingSignOut';

export const searcherKeys = { me: (token: string | null) => ['searchers', 'me', token] as const };

/** POST /api/auth/phone-number/send-otp: sends a sign-in code to the phone (UC-F01). `phoneNumber` is E.164. */
export const sendCode = (phoneNumber: string) =>
  apiRequest('/auth/phone-number/send-otp', {
    baseUrl: apiBaseUrl,
    token: null,
    method: 'POST',
    body: { phoneNumber },
  });

/** POST /api/auth/phone-number/verify: the session of a right code; the first code of a number creates the searcher. */
export const verifyCode = (phoneNumber: string, code: string) =>
  apiRequest('/auth/phone-number/verify', {
    baseUrl: apiBaseUrl,
    token: null,
    method: 'POST',
    body: { phoneNumber, code },
    schema: PhoneSignIn,
  });

/**
 * Signs out (UC-F01): the phone forgets the searcher and everything read for them, and the server is asked to end the
 * session, which also forgets this phone's push token. Without a connection the phone is signed out all the same, and
 * the server is asked again later (`useSignOutRetry`).
 */
export function useSignOut() {
  const queryClient = useQueryClient();
  return async () => {
    const { token, signOut } = useSession.getState();
    if (token) {
      // Kept first, so an app closed right now still ends the session on its next launch.
      await rememberSignOut(token).catch(() => undefined);
      // Not awaited: a slow network must not hold the searcher signed in.
      void sendSignOut(token);
      void forgetPushOnDevice();
    }
    await signOut();
    // A code waiting on the join screen is this searcher's wish, not the next one's.
    useSession.setState({ pendingJoinCode: null });
    queryClient.clear();
  };
}

/** The signed-in searcher's profile. It is a 404 until the searcher enters a name. */
export function useSearcherProfile() {
  const { token, restored } = useSession();
  return useQuery({
    queryKey: searcherKeys.me(token),
    queryFn: ({ signal }) =>
      apiRequest('/searchers/me', { baseUrl: apiBaseUrl, token, schema: SearcherProfile, signal }),
    enabled: restored && !!token,
    retry: false,
  });
}

/** PUT /api/searchers/me: saves the name entered on first sign-in. */
export function useSaveName() {
  const token = useSession((s) => s.token);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      apiRequest('/searchers/me', {
        baseUrl: apiBaseUrl,
        token,
        method: 'PUT',
        body: { name },
        schema: SearcherProfile,
      }),
    onSuccess: (profile) => queryClient.setQueryData(searcherKeys.me(token), profile),
  });
}

export type StartRoute = typeof routes.login | typeof routes.join | typeof routes.map | typeof routes.name;

/**
 * Where the app opens (UC-F01): sign-in, the name on first sign-in, the mission the searcher was in (UC-F16) or the
 * join screen for a returning searcher with none. Null while that is not known yet. A saved session survives a
 * server that cannot be reached; only a refusal ends it.
 */
export function useStartRoute(): StartRoute | null {
  const { token, restored, signOut, missionId, participation, pendingJoinCode } = useSession();
  const profile = useSearcherProfile();
  const status = profile.error instanceof ApiRequestError ? profile.error.status : null;
  const unauthenticated = !!token && status === 401;

  useEffect(() => {
    if (unauthenticated) void signOut();
  }, [unauthenticated, signOut]);

  if (!restored) return null;
  if (!token || unauthenticated) return routes.login;
  // A searcher who was in a mission goes back to it, also without a connection (UC-F16, decision 68).
  // A join link after the activity ended is a wish to join again, not to see how the last one ended.
  const joiningAgain = !!pendingJoinCode && participation?.status === 'ended';
  // At once, not after the server answered: only a searcher with a name could join, and the mission is saved on the
  // phone. A session refused meanwhile is signed out by the live connection, and the map then offers to sign in.
  if (missionId && !joiningAgain) return routes.map;
  if (profile.isSuccess) return routes.join;
  if (profile.isError) return status === 404 ? routes.name : routes.join;
  return null;
}

/** `42` as `00:42`. */
export function formatCountdown(seconds: number): string {
  return `${padNumber(Math.floor(seconds / 60))}:${padNumber(seconds % 60)}`;
}

const NETWORK = 'אין חיבור לשרת. יש לבדוק את החיבור ולנסות שוב.';
const status = (error: unknown) => (error instanceof ApiRequestError ? error.status : null);

export const INVALID_PHONE = `מספר הטלפון לא תקין. יש להזין מספר נייד, למשל ${ltr('050-1234567')}.`;

/** Better Auth errors do not use the API's error shape, so the message goes by status. */
export function sendCodeErrorMessage(error: unknown, counting = false): string {
  const code = status(error);
  if (code === 0) return NETWORK;
  if (code === 400) return INVALID_PHONE;
  if (code === 429) {
    const wait = error instanceof ApiRequestError ? error.retryAfter : undefined;
    const base = 'התבקשו יותר מדי קודים למספר הזה.';
    // While the button counts down, a second, frozen time here would contradict it.
    if (counting) return base;
    return wait === undefined
      ? `${base} אפשר לנסות שוב מאוחר יותר.`
      : `${base} אפשר לנסות שוב בעוד ${ltr(formatCountdown(wait))}.`;
  }
  return 'שליחת הקוד נכשלה. אפשר לנסות שוב.';
}

export function verifyErrorMessage(error: unknown): string {
  const code = status(error);
  if (code === 0) return NETWORK;
  if (code === 400) return 'הקוד שגוי או שפג תוקפו. אפשר לבקש קוד חדש.';
  if (code === 403) return 'יותר מדי ניסיונות שגויים. בקש קוד חדש.';
  return 'האימות נכשל. אפשר לנסות שוב.';
}

export function saveNameErrorMessage(error: unknown): string {
  const code = status(error);
  if (code === 0) return NETWORK;
  if (code === 400) return 'השם לא תקין.';
  return 'שמירת השם נכשלה. אפשר לנסות שוב.';
}

/**
 * Whether the searcher can go on after the code was right (UC-F01). A first sign-in has no profile yet (404), which
 * sends them to the name screen. Any other failure is transient and must not decide for them: `false`, so they stay
 * and try again.
 */
export async function canContinueAfterSignIn(): Promise<boolean> {
  try {
    const token = useSession.getState().token;
    await apiRequest('/searchers/me', { baseUrl: apiBaseUrl, token, schema: SearcherProfile });
    return true;
  } catch (error) {
    const status = error instanceof ApiRequestError ? error.status : null;
    return status === 404 || status === 401;
  }
}
