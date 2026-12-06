import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COVERAGE_REFRESH_MS, refreshCoverageCells } from '.';

afterEach(() => vi.useRealTimers());

describe('refreshCoverageCells', () => {
  it('reads at once, then gathers the next changes into one read at the end of the interval', () => {
    vi.useFakeTimers();
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const missionId = 'refresh-test-1';

    refreshCoverageCells(queryClient, missionId);
    expect(invalidate).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 10; i++) refreshCoverageCells(queryClient, missionId);
    expect(invalidate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(COVERAGE_REFRESH_MS);
    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it('keeps each mission apart', () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    refreshCoverageCells(queryClient, 'refresh-test-2');
    refreshCoverageCells(queryClient, 'refresh-test-3');
    expect(invalidate).toHaveBeenCalledTimes(2);
  });
});
