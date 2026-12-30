import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SignOut } from '.';
import { assigned } from '../../reports/fixtures';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { useSession } from '../../state/session';
import { secureStoreItems } from '../../test/secureStore';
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
  render(<SignOut />, { wrapper: TestProviders });
  fireEvent.click(screen.getByRole('button', { name: 'יציאה מהחשבון' }));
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
    fireEvent.click(await screen.findByRole('button', { name: 'יציאה' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
    expect(signOut).toHaveBeenCalledOnce();
    expect(router.dismissAll).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/auth/sign-out'), expect.anything());
  });

  it('does not sign out during a mission: it says to finish the activity first', async () => {
    useSession.setState({ missionId: 'm1', participation: assigned });
    open();
    expect(await screen.findByText('אתה באמצע מסע')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(יציאה|יציאה ומחיקה)$/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'הבנתי' }));
    expect(signOut).not.toHaveBeenCalled();
  });

  it('says what was not sent yet before deleting it', async () => {
    unsent.count = 2;
    open();
    expect(await screen.findByText('יש נתונים שעוד לא נשלחו')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'להישאר מחובר' }));
    expect(signOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'יציאה מהחשבון' }));
    fireEvent.click(await screen.findByRole('button', { name: 'יציאה ומחיקה' }));
    await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
  });

  it('warns about an SOS that was not delivered, which is not in the queue', async () => {
    useUndeliveredSos.setState({ key: assigned.id, failure: 'ended' });
    open();
    expect(await screen.findByText('יש נתונים שעוד לא נשלחו')).toBeTruthy();
    useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
  });

  it('forgets a waiting join code, and signs out even when the server cannot be reached', async () => {
    useSession.setState({ pendingJoinCode: 'K7-4Q2' });
    fetch.mockRejectedValueOnce(new TypeError('offline'));
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'יציאה' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
    expect(useSession.getState().pendingJoinCode).toBeNull();
    // Kept for a later try, so the session and its push token do not stay on the server.
    expect(secureStoreItems.get('trace.pending-sign-outs')).toBe('["tok"]');
  });

  it('stays, and says so, when the phone could not forget the searcher', async () => {
    signOut.mockRejectedValueOnce(new Error('disk'));
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'יציאה' }));
    expect(await screen.findByText('היציאה נכשלה. אפשר לנסות שוב.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'יציאה' })).not.toHaveAttribute('aria-disabled', 'true');
  });
});
