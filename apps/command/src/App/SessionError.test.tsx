import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_RETRY_MS, SESSION_TIMEOUT_MS } from '../auth';
import { ThemeProvider } from '../theme/theme';
import { App } from '.';

vi.mock('../map/provider', () => ({ getMapProvider: () => ({}) }));
vi.mock('./Backdrop', () => ({ Backdrop: () => null }));
vi.mock('./Console', () => ({ Console: () => <p>הקונסולה</p> }));

const UNREACHABLE = 'אין חיבור לשרת. מנסה שוב.';
const session = {
  user: { id: '00000000-0000-4000-8000-0000000000c1', name: 'רונית לוי', email: 'c@trace.local', role: 'commander' },
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Renders the app over a server whose answers the test changes through the returned object. */
function renderApp(answer: () => Response) {
  const server = { answer };
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => server.answer());
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return server;
}

const down = () => {
  throw new TypeError('Failed to fetch');
};

describe('App when the session cannot be read', () => {
  beforeEach(() => {
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    ['the server is unreachable', down],
    ['the server fails', () => json({}, 500)],
  ])('says so instead of showing the login screen when %s', async (_case, answer) => {
    renderApp(answer);
    expect(await screen.findByText(UNREACHABLE)).toBeInTheDocument();
    expect(screen.queryByLabelText('סיסמה')).not.toBeInTheDocument();
  });

  it('opens the console when the retry button reaches the server', async () => {
    const server = renderApp(down);
    await screen.findByText(UNREACHABLE);
    server.answer = () => json(session);
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(await screen.findByText('הקונסולה')).toBeInTheDocument();
  });

  it('retries by itself and keeps the message while it does', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const server = renderApp(down);
    await screen.findByText(UNREACHABLE);
    await vi.advanceTimersByTimeAsync(SESSION_RETRY_MS);
    expect(screen.getByText(UNREACHABLE)).toBeInTheDocument();
    server.answer = () => json(session);
    await vi.advanceTimersByTimeAsync(SESSION_RETRY_MS);
    expect(await screen.findByText('הקונסולה')).toBeInTheDocument();
  });

  it('gives up on a server that takes the request and never answers', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </QueryClientProvider>,
    );
    await vi.advanceTimersByTimeAsync(SESSION_TIMEOUT_MS);
    expect(await screen.findByText(UNREACHABLE)).toBeInTheDocument();
  });

  it.each([
    ['there is no session', () => json(null)],
    ['the session is refused', () => json({}, 401)],
  ])('shows the login screen when %s', async (_case, answer) => {
    renderApp(answer);
    expect(await screen.findByLabelText('סיסמה')).toBeInTheDocument();
    expect(screen.queryByText(UNREACHABLE)).not.toBeInTheDocument();
  });
});
