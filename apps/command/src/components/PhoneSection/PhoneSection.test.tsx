import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhoneSection } from '.';

function renderSection(phoneNumber: string | null = null) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <PhoneSection phoneNumber={phoneNumber} />
    </QueryClientProvider>,
  );
}

const sent = () => vi.mocked(globalThis.fetch).mock.calls.map(([, init]) => init?.body);

describe('PhoneSection', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the saved number in local form', () => {
    renderSection('+972523401187');
    expect(screen.getByLabelText('מספר טלפון')).toHaveValue('052-340-1187');
  });

  it('saves with an icon button on the same row as the field', () => {
    renderSection();
    const save = screen.getByRole('button', { name: 'שמירה' });
    expect(save).toHaveTextContent('');
    expect(save.parentElement).toContainElement(screen.getByLabelText('מספר טלפון'));
  });

  it('saves a typed number and confirms', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ phoneNumber: '+972523401187' }));
    renderSection();
    fireEvent.change(screen.getByLabelText('מספר טלפון'), { target: { value: '0523401187' } });
    fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
    expect(await screen.findByText('המספר נשמר.')).toBeInTheDocument();
    expect(sent()).toEqual([JSON.stringify({ phoneNumber: '0523401187' })]);
  });

  it('sends one request for a double click, and typing meanwhile does not open the way to another', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}));
    renderSection();
    const field = screen.getByLabelText('מספר טלפון');
    fireEvent.change(field, { target: { value: '0523401187' } });
    fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
    fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
    fireEvent.change(field, { target: { value: '0523401188' } });
    fireEvent.submit(field);
    // The request leaves on a later tick, so wait for any second one before counting.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not call a number saved when it was typed while another was on its way', async () => {
    let answer: (response: Response) => void = () => {};
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderSection();
    const field = screen.getByLabelText('מספר טלפון');
    fireEvent.change(field, { target: { value: '0523401187' } });
    fireEvent.submit(field);
    fireEvent.change(field, { target: { value: '0523401188' } });
    await new Promise((resolve) => setTimeout(resolve, 50));
    answer(Response.json({ phoneNumber: '+972523401187' }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText('המספר נשמר.')).not.toBeInTheDocument();
  });

  it('does not send a number that is not a phone number', () => {
    vi.spyOn(globalThis, 'fetch');
    renderSection();
    fireEvent.change(screen.getByLabelText('מספר טלפון'), { target: { value: '12ab' } });
    fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
    expect(screen.getByText('המספר אינו תקין. למשל 052-340-1187.')).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('removes the number when the field is emptied', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ phoneNumber: null }));
    renderSection('+972523401187');
    fireEvent.change(screen.getByLabelText('מספר טלפון'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
    expect(await screen.findByText('המספר נשמר.')).toBeInTheDocument();
    expect(sent()).toEqual([JSON.stringify({ phoneNumber: null })]);
  });

  it('says when the number belongs to another account', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ error: { code: 'PHONE_IN_USE', message: 'x' } }, { status: 409 }),
    );
    renderSection();
    fireEvent.change(screen.getByLabelText('מספר טלפון'), { target: { value: '0523401187' } });
    fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('המספר כבר משויך לחשבון אחר.');
  });

  it('says when saving failed', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
    renderSection();
    fireEvent.change(screen.getByLabelText('מספר טלפון'), { target: { value: '0523401187' } });
    fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('השמירה נכשלה. נסו שוב.'));
  });
});
