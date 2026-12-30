import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PasswordSection } from '.';

function renderSection() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <PasswordSection />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'החלפת סיסמה' }));
}

const fill = (current: string, next: string, again: string) => {
  fireEvent.change(screen.getByLabelText('סיסמה נוכחית'), { target: { value: current } });
  fireEvent.change(screen.getByLabelText('סיסמה חדשה'), { target: { value: next } });
  fireEvent.change(screen.getByLabelText('הסיסמה החדשה שוב'), { target: { value: again } });
  fireEvent.click(screen.getByRole('button', { name: 'החלפה' }));
};

const NEW = 'a-brand-new-passphrase';

describe('PasswordSection', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is a button until pressed', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PasswordSection />
      </QueryClientProvider>,
    );
    expect(screen.queryByLabelText('סיסמה נוכחית')).not.toBeInTheDocument();
  });

  it('sends the passwords, signs out other sessions and confirms', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ status: true }));
    renderSection();
    fill('old-password-123', NEW, NEW);
    expect(await screen.findByText('הסיסמה הוחלפה. ההפעלות האחרות נותקו.')).toBeInTheDocument();
    expect(fetch.mock.calls[0]?.[0]).toBe('/api/auth/change-password');
    expect(fetch.mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({ currentPassword: 'old-password-123', newPassword: NEW, revokeOtherSessions: true }),
    );
  });

  it('sends one request for a double click, and typing meanwhile does not open the way to another', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}));
    renderSection();
    fill('old-password-123', NEW, NEW);
    fireEvent.click(screen.getByRole('button', { name: /החלפה|מחליף/ }));
    fireEvent.change(screen.getByLabelText('סיסמה נוכחית'), { target: { value: 'old-password-1234' } });
    fireEvent.submit(screen.getByLabelText('סיסמה נוכחית'));
    // The request leaves on a later tick, so wait for any second one before counting.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not send a new password under 12 characters', () => {
    vi.spyOn(globalThis, 'fetch');
    renderSection();
    fill('old-password-123', 'short', 'short');
    expect(screen.getByText('הסיסמה החדשה חייבת להכיל לפחות 12 תווים.')).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('does not send a new password of spaces only', () => {
    vi.spyOn(globalThis, 'fetch');
    renderSection();
    fill('old-password-123', ' '.repeat(12), ' '.repeat(12));
    expect(screen.getByText('הסיסמה החדשה לא יכולה להיות רווחים בלבד.')).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('does not send a new password over 128 characters', () => {
    vi.spyOn(globalThis, 'fetch');
    renderSection();
    fill('old-password-123', 'a'.repeat(129), 'a'.repeat(129));
    expect(screen.getByText('הסיסמה החדשה יכולה להכיל עד 128 תווים.')).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('does not send when the repeated password differs', () => {
    vi.spyOn(globalThis, 'fetch');
    renderSection();
    fill('old-password-123', NEW, `${NEW}x`);
    expect(screen.getByText('שתי הסיסמאות החדשות אינן זהות.')).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('says when the current password is wrong', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ code: 'INVALID_PASSWORD' }, { status: 400 }));
    renderSection();
    fill('wrong-password-1', NEW, NEW);
    expect(await screen.findByText('הסיסמה הנוכחית שגויה.')).toBeInTheDocument();
  });
});
