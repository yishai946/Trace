import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignOut } from '.';
import { assigned } from '../../reports/fixtures';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const router = vi.hoisted(() => ({ canDismiss: () => true, dismissAll: vi.fn(), replace: vi.fn(), push: vi.fn() }));
vi.mock('expo-router', () => ({ useRouter: () => router, usePathname: () => '/more' }));
const unsent = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../outbox', async (original) => ({
  ...(await original()),
  pendingCount: async () => unsent.count,
  clearOutbox: async () => {},
}));

const signOut = vi.fn(async () => {});
const fetch = vi.fn(async () => new Response('{}'));
const open = () => {
  render(<SignOut as="button" />, { wrapper: TestProviders });
  fireEvent.click(screen.getByRole('button', { name: 'התנתקות' }));
};

beforeEach(() => {
  unsent.count = 0;
  vi.stubGlobal('fetch', fetch);
  useSession.setState({ ...useSession.getInitialState(), restored: true, token: 'tok', signOut });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  useSession.setState(useSession.getInitialState());
});

describe('SignOut', () => {
  it('asks once more, ends the session on the server and the phone, and goes to sign-in', async () => {
    open();
    expect(signOut).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'התנתק' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
    expect(signOut).toHaveBeenCalledOnce();
    expect(router.dismissAll).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/auth/sign-out'), expect.anything());
  });

  it('does not sign out during a mission: it says to finish the activity first', async () => {
    useSession.setState({ missionId: 'm1', participation: assigned });
    open();
    expect(await screen.findByText('אתה באמצע מסע')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(התנתק|התנתק ומחק)$/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'הבנתי' }));
    expect(signOut).not.toHaveBeenCalled();
  });

  it('says what was not sent yet before deleting it', async () => {
    unsent.count = 2;
    open();
    expect(await screen.findByText('יש נתונים שעוד לא נשלחו')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'להישאר מחובר' }));
    expect(signOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'התנתקות' }));
    fireEvent.click(await screen.findByRole('button', { name: 'התנתק ומחק' }));
    await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
  });
});
