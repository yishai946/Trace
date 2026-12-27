import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminCommandersPage } from '.';

const ronit = { id: 'c1', name: 'רונית לוי', email: 'ronit@x.il', activeMissions: 2 };
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function show(post: () => Response) {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (_url, init) => (init?.method === 'POST' ? post() : reply(200, [ronit])));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdminCommandersPage />
    </QueryClientProvider>,
  );
  return fetch;
}

function fill(password = 'a-long-first-password') {
  fireEvent.change(screen.getByRole('textbox', { name: /^שם/ }), { target: { value: 'דן כהן' } });
  fireEvent.change(screen.getByRole('textbox', { name: /^אימייל/ }), { target: { value: 'dan@x.il' } });
  fireEvent.change(screen.getByRole('textbox', { name: /^סיסמה ראשונה/ }), { target: { value: password } });
}

afterEach(() => vi.restoreAllMocks());

describe('AdminCommandersPage (UC-C31)', () => {
  it('lists the commanders with their active missions', async () => {
    show(() => reply(201, ronit));
    expect(await screen.findByRole('rowheader', { name: 'רונית לוי' })).toBeInTheDocument();
    expect(screen.getByText('ronit@x.il')).toBeInTheDocument();
  });

  it('needs a password of 12 characters before the account can be created', async () => {
    show(() => reply(201, ronit));
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    fill('short');
    expect(screen.getByRole('button', { name: 'צור חשבון' })).toBeDisabled();
  });

  it('creates the account and shows the first password once', async () => {
    const fetch = show(() => reply(201, { ...ronit, id: 'c2', name: 'דן כהן', email: 'dan@x.il', activeMissions: 0 }));
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'צור חשבון' }));
    expect(await screen.findByRole('status')).toHaveTextContent('a-long-first-password');
    const post = fetch.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      name: 'דן כהן',
      email: 'dan@x.il',
      password: 'a-long-first-password',
    });
  });

  it('says so when the email already has an account', async () => {
    show(() => reply(409, { error: { code: 'EMAIL_IN_USE', message: 'in use' } }));
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'צור חשבון' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('כבר קיים חשבון'));
  });
});
