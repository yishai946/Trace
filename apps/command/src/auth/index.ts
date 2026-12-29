import { AuthSession, OwnPhone, type SignInBody } from '@trace/schemas';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { ApiRequestError, apiRequest } from '../api';
import { resetLocation } from '../navigation/location';

export const sessionKey = ['session'] as const;

/** How often an unread session is asked for again. */
export const SESSION_RETRY_MS = 5000;
/** A server that takes the session request and never answers counts as unreachable after this long. */
export const SESSION_TIMEOUT_MS = 10_000;

/** The signed-in commander, or null. The session itself is an HttpOnly cookie the API sets. */
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) =>
      apiRequest('/auth/get-session', { schema: AuthSession, signal, timeoutMs: SESSION_TIMEOUT_MS }),
    staleTime: Infinity,
    retry: false,
    refetchInterval: (query) =>
      query.state.data === undefined && query.state.errorUpdateCount > 0 ? SESSION_RETRY_MS : false,
  });
}

/** Signs in with email and password (UC-C01), then reloads the session. */
export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SignInBody) => apiRequest('/auth/sign-in/email', { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionKey }),
  });
}

/**
 * Signs out and drops every cached response, so the next user starts clean. Only after the server revoked the
 * session: if the request fails, the cookie is still valid and the console stays signed in (a 401 is handled by the
 * global handler in main.tsx).
 */
export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest('/auth/sign-out', { method: 'POST', body: {} }),
    onSuccess: () => {
      // The next user of this tab starts at the start, without the last one's screens and filters.
      resetLocation();
      signedOut(queryClient);
    },
  });
}

/** Shows the login screen: clears cached data and marks the session as gone. */
export function signedOut(queryClient: QueryClient) {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });
  queryClient.setQueryData(sessionKey, null);
}

/** A request answered 401: the session expired or was revoked. */
export const isSignedOutError = (error: unknown) => error instanceof ApiRequestError && error.status === 401;

const SIGN_IN_MESSAGES: Record<number, string> = {
  0: 'אין חיבור לשרת. בדקו את החיבור ונסו שוב.',
  401: 'האימייל או הסיסמה שגויים. בדקו ונסו שוב.',
  429: 'יותר מדי ניסיונות כניסה. המתינו דקה ונסו שוב.',
};

/** A Hebrew message for a failed sign-in. Better Auth errors do not use the API's error shape, so go by status. */
export function signInErrorMessage(error: unknown): string {
  return (error instanceof ApiRequestError && SIGN_IN_MESSAGES[error.status]) || 'הכניסה נכשלה. נסו שוב.';
}

/** What is missing from the sign-in form, or null when both fields are filled. Checked before asking the server. */
export function missingSignInFieldsMessage(email: string, password: string): string | null {
  const noEmail = email.trim() === '';
  const noPassword = password === '';
  if (noEmail && noPassword) return 'יש למלא אימייל וסיסמה.';
  if (noEmail) return 'יש למלא אימייל.';
  return noPassword ? 'יש למלא סיסמה.' : null;
}

/** Saves the commander's phone number (or removes it with `null`), then reloads the session that carries it. */
export function useSetOwnPhone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (phoneNumber: string | null) =>
      apiRequest('/me/phone', { method: 'PUT', body: { phoneNumber }, schema: OwnPhone }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionKey }),
  });
}

/**
 * Changes the signed-in user's own password. The server signs out their other sessions; this one stays. A wrong
 * current password answers 400 (Better Auth, not the API's error shape).
 */
export function useChangePassword() {
  return useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) =>
      apiRequest('/auth/change-password', { method: 'POST', body: { ...body, revokeOtherSessions: true } }),
  });
}
