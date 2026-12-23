import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfileInvite } from '.';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const push = vi.fn();
vi.mock('expo-router', () => ({ useRouter: () => ({ push, back: () => {}, replace: () => {} }) }));

const empty = {
  fitness: null,
  experience: null,
  skills: [],
  equipment: [],
  organization: null,
  links: [],
  note: null,
  updatedAt: null,
};
let profile: Record<string, unknown> = empty;

beforeEach(() => {
  profile = empty;
  push.mockClear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(profile), { headers: { 'content-type': 'application/json' } })),
  );
  useSession.setState({ ...useSession.getInitialState(), restored: true, token: 'tok' });
});
afterEach(() => vi.unstubAllGlobals());

/** A fresh query cache stands for a restart of the app: only what the phone saved is left. */
const show = () =>
  render(
    <TestProviders client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProfileInvite />
    </TestProviders>,
  );

describe('ProfileInvite (UC-F18 step 2)', () => {
  it('invites a searcher with an empty profile and opens the profile', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'מילוי פרופיל' }));
    expect(push).toHaveBeenCalledWith('/profile', { dangerouslySingular: true });
  });

  it('does not come back once closed, also after a restart', async () => {
    const first = show();
    fireEvent.click(await screen.findByRole('button', { name: 'לא עכשיו' }));
    await waitFor(() => expect(screen.queryByLabelText('הזמנה למלא פרופיל')).toBeNull());
    first.unmount();

    show();
    // The profile has loaded, and the invitation still stays closed.
    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByLabelText('הזמנה למלא פרופיל')).toBeNull();
  });

  it('is not shown once the searcher filled in something', async () => {
    profile = { ...empty, fitness: 'low', updatedAt: '2026-10-03T13:00:00.000Z' };
    show();
    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByLabelText('הזמנה למלא פרופיל')).toBeNull();
  });
});
