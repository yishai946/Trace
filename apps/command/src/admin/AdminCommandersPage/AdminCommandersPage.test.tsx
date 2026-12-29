import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

afterEach(() => {
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
});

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

  it('refuses a password of spaces only and says so at the field', async () => {
    const fetch = show(() => reply(201, ronit));
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    fill(' '.repeat(12));
    expect(screen.getByRole('alert')).toHaveTextContent('רווחים בלבד');
    expect(screen.getByRole('textbox', { name: /^סיסמה ראשונה/ })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'צור חשבון' })).toBeDisabled();
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('says at the field that a password is too long', async () => {
    show(() => reply(201, ronit));
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    fill('a'.repeat(129));
    expect(screen.getByRole('alert')).toHaveTextContent('עד 128 תווים');
    expect(screen.getByRole('button', { name: 'צור חשבון' })).toBeDisabled();
  });

  it('says at the email field that the address is not valid, and sends nothing', async () => {
    const fetch = show(() => reply(201, ronit));
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    fill();
    const email = screen.getByRole('textbox', { name: /^אימייל/ });
    fireEvent.change(email, { target: { value: 'dan@x' } });
    fireEvent.click(screen.getByRole('button', { name: 'צור חשבון' }));
    expect(screen.getByRole('alert')).toHaveTextContent('כתובת אימייל לא תקינה');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
    fireEvent.change(email, { target: { value: 'dan@x.il' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('drops the earlier server error once the email is edited', async () => {
    show(() => reply(409, { error: { code: 'EMAIL_IN_USE', message: 'in use' } }));
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'צור חשבון' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('כבר קיים חשבון'));
    fireEvent.change(screen.getByRole('textbox', { name: /^אימייל/ }), { target: { value: 'bad@x' } });
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('still shows the password when the email is edited while the account is being created', async () => {
    let answer: (res: Response) => void = () => {};
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) =>
      init?.method === 'POST'
        ? new Promise<Response>((resolve) => (answer = resolve))
        : Promise.resolve(reply(200, [ronit])),
    );
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AdminCommandersPage />
      </QueryClientProvider>,
    );
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'צור חשבון' }));
    await screen.findByRole('button', { name: 'יוצר…' });
    fireEvent.change(screen.getByRole('textbox', { name: /^אימייל/ }), { target: { value: 'other@x.il' } });
    answer(reply(201, { ...ronit, id: 'c2' }));
    expect(await screen.findByRole('status')).toHaveTextContent('a-long-first-password');
  });

  it('sends one request for a double click on create', async () => {
    const fetch = show(() => reply(201, ronit));
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    fill();
    const button = screen.getByRole('button', { name: 'צור חשבון' });
    act(() => {
      button.click();
      button.click();
    });
    await screen.findByRole('status');
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
  });

  it.each([
    ['create', 'צור חשבון', 'אין חיבור לשרת. החשבון לא נוצר.'],
    ['reset', 'איפוס', 'אין חיבור לשרת. הסיסמה לא אופסה.'],
  ])('fails %s at once without a connection, and sends nothing later', async (kind, name, message) => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      if (init?.method && init.method !== 'GET') throw new TypeError('offline');
      return reply(200, [ronit]);
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AdminCommandersPage />
      </QueryClientProvider>,
    );
    await screen.findByRole('rowheader', { name: 'רונית לוי' });
    if (kind === 'create') fill();
    else {
      fireEvent.click(screen.getByRole('button', { name: 'איפוס סיסמה' }));
      const field = screen.getByRole('textbox', { name: /^סיסמה חדשה/ });
      fireEvent.change(field, { target: { value: 'a-brand-new-passphrase' } });
    }
    onlineManager.setOnline(false);
    fireEvent.click(screen.getByRole('button', { name }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    onlineManager.setOnline(true);
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'POST' || init?.method === 'PUT')).toHaveLength(1);
  });

  it('sends one request for a double click on reset', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (_url, init) =>
        init?.method === 'PUT' ? new Response(null, { status: 204 }) : reply(200, [ronit]),
      );
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AdminCommandersPage />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'איפוס סיסמה' }));
    const field = screen.getByRole('textbox', { name: /^סיסמה חדשה/ });
    fireEvent.change(field, { target: { value: 'a-brand-new-passphrase' } });
    const button = screen.getByRole('button', { name: 'איפוס' });
    act(() => {
      button.click();
      button.click();
    });
    await screen.findByRole('status');
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'PUT')).toHaveLength(1);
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

  it('gives a commander who forgot their password a new one, shown once', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (_url, init) =>
        init?.method === 'PUT' ? new Response(null, { status: 204 }) : reply(200, [ronit]),
      );
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AdminCommandersPage />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'איפוס סיסמה' }));
    const field = screen.getByRole('textbox', { name: /^סיסמה חדשה/ });
    fireEvent.change(field, { target: { value: 'short' } });
    expect(screen.getByRole('button', { name: 'איפוס' })).toBeDisabled();
    fireEvent.change(field, { target: { value: ' '.repeat(12) } });
    expect(screen.getByRole('alert')).toHaveTextContent('רווחים בלבד');
    expect(screen.getByRole('button', { name: 'איפוס' })).toBeDisabled();
    fireEvent.change(field, { target: { value: 'a-brand-new-passphrase' } });
    fireEvent.click(screen.getByRole('button', { name: 'איפוס' }));
    expect(await screen.findByRole('status')).toHaveTextContent('a-brand-new-passphrase');
    const put = fetch.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(put?.[0]).toBe('/api/admin/commanders/c1/password');
    expect(put?.[1]?.body).toBe(JSON.stringify({ password: 'a-brand-new-passphrase' }));
  });
});
