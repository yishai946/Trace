import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminStatsPage } from '.';

const stats = {
  total: 7,
  byStatus: { active: 2, paused: 1, ended_located: 3, ended_stopped: 1 },
  averageDurationMinutes: 184.26,
  averageSearchers: 11,
  averageCoverage: 58,
  sosAlerts: 4,
  categories: [
    { category: 'dementia', count: 3 },
    { category: null, count: 1 },
  ],
};

function show() {
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(
      async () => new Response(JSON.stringify(stats), { headers: { 'content-type': 'application/json' } }),
    );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdminStatsPage />
    </QueryClientProvider>,
  );
  return fetch;
}

afterEach(() => vi.restoreAllMocks());

describe('AdminStatsPage (UC-C30)', () => {
  it('shows the totals, the averages and the missions by state and category', async () => {
    show();
    const totals = await screen.findByText('מסעות');
    expect(totals.closest('div')).toHaveTextContent('7');
    expect(screen.getByText('משך ממוצע (דקות)').closest('div')).toHaveTextContent('184.3');
    expect(screen.getByText('כיסוי ממוצע').closest('div')).toHaveTextContent('58%');
    expect(screen.getByRole('progressbar', { name: 'הסתיים, אותר' })).toHaveAttribute('value', '3');
    expect(screen.getByText('לא ידוע')).toBeInTheDocument();
  });

  it('asks again for the days chosen', async () => {
    const fetch = show();
    await screen.findByText('כיסוי ממוצע');
    fireEvent.change(screen.getByLabelText('נפתח מתאריך'), { target: { value: '2026-12-01' } });
    await waitFor(() =>
      expect(fetch).toHaveBeenLastCalledWith(
        expect.stringContaining('from=2026-11-30T22%3A00%3A00.000Z'),
        expect.anything(),
      ),
    );
  });
});
