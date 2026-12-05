import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { vi } from 'vitest';

/** What the stubbed server holds for the commander, as the seen-state routes of the API keep it (#444). */
export interface SeenServer {
  seen: Set<string>;
  sosAcks: Set<string>;
  /** Every POST, in order. */
  posts: { missionId: string; kind: string; ids: string[] }[];
}

const json = (body: unknown) => new Response(JSON.stringify(body));

export const newSeenServer = (seen: string[] = [], sosAcks: string[] = []): SeenServer => ({
  seen: new Set(seen),
  sosAcks: new Set(sosAcks),
  posts: [],
});

/** Answers the seen-state routes from `server`, or returns undefined for any other URL. */
export function answerSeen(server: SeenServer, url: string, init?: RequestInit): Response | undefined {
  const post = /\/missions\/([^/]+)\/seen$/.exec(url);
  if (post && init?.method === 'POST') {
    const body = JSON.parse(String(init.body)) as { kind: string; ids: string[] };
    server.posts.push({ missionId: post[1] ?? '', ...body });
    for (const id of body.ids) (body.kind === 'sos_ack' ? server.sosAcks : server.seen).add(id);
    return new Response(null, { status: 204 });
  }
  if (url.endsWith('/seen')) return json({ ids: [...server.seen] });
  if (url.endsWith('/me/sos-acks')) return json({ ids: [...server.sosAcks] });
  return undefined;
}

/**
 * Stands in for `/missions/:id/seen` and `/me/sos-acks`. `fail` makes every read fail, as when the server is down.
 * The server outlives the components, so a test can render again to see what a reload shows.
 */
export function stubSeenServer({
  seen = [],
  sosAcks = [],
  fail = false,
}: { seen?: string[]; sosAcks?: string[]; fail?: boolean } = {}): SeenServer {
  const server = newSeenServer(seen, sosAcks);
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    if (fail) return Promise.resolve(new Response('{}', { status: 500 }));
    return Promise.resolve(answerSeen(server, String(input), init) ?? new Response('{}', { status: 404 }));
  });
  return server;
}

/** A query client of its own for each render, so a "reload" starts with nothing cached. */
export function QueryWrapper({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
