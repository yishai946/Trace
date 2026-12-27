import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssignCommander } from './AssignCommander';

function show(commanders: unknown[], onChange = vi.fn()) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    async () => new Response(JSON.stringify(commanders), { headers: { 'content-type': 'application/json' } }),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AssignCommander value="" onChange={onChange} />
    </QueryClientProvider>,
  );
  return onChange;
}

afterEach(() => vi.restoreAllMocks());

describe('AssignCommander (UC-C02)', () => {
  it('offers the commanders and reports the one picked', async () => {
    const onChange = show([
      { id: 'c1', name: 'רונית לוי', email: 'r@x.il', activeMissions: 2 },
      { id: 'c2', name: 'דן כהן', email: 'd@x.il', activeMissions: 0 },
    ]);
    fireEvent.click(await screen.findByRole('button', { name: /בחרו מנהל מסע/ }));
    fireEvent.click(await screen.findByRole('option', { name: /רונית לוי/ }));
    expect(onChange).toHaveBeenCalledWith('c1');
  });

  it('says to create a commander account first when there is none', async () => {
    show([]);
    expect(await screen.findByText(/אין עדיין מנהלי מסע/)).toBeInTheDocument();
  });
});
