const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Where `vite preview` (the deployed Command, docs/DEPLOYMENT.md) forwards `/api`: it must be https, so coordinates
 * never cross the network in the clear (#900). A loopback address stays allowed for trying the build on one machine.
 * Returns the address unchanged.
 */
export function secureApiTarget(target: string): string {
  if (!URL.canParse(target)) throw new Error(`VITE_API_PROXY is "${target}", which is not an address.`);
  const { protocol, hostname } = new URL(target);
  if (protocol === 'https:' || (protocol === 'http:' && LOOPBACK_HOSTS.has(hostname))) return target;
  throw new Error(`VITE_API_PROXY is "${target}": the deployed Command reaches the API over https only.`);
}
