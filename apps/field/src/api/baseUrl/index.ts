const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '10.0.2.2']);

/**
 * The API address from `EXPO_PUBLIC_API_URL`, or undefined when it is unset or not allowed (#900). A build that is not
 * a development build (`__DEV__` false) takes https only, so coordinates never leave the phone in the clear: an
 * `http` address counts as no address and the app says the API is not set. Development builds also take `http`, for
 * the API on the developer's computer.
 */
export function resolveApiBaseUrl(raw: string | undefined, isDev: boolean): string | undefined {
  const value = raw?.trim();
  if (!value || !URL.canParse(value)) return undefined;
  const { protocol, hostname } = new URL(value);
  if (protocol === 'https:') return value;
  if (isDev && protocol === 'http:' && (LOOPBACK_HOSTS.has(hostname) || /^[\d.]+$/.test(hostname))) return value;
  return undefined;
}
