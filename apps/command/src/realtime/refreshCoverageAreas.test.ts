import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mission } from '../mission/fixtures';
import { missionKeys } from '../mission/missionQueries';
import { COVERAGE_REFRESH_MS, refreshCoverageAreas } from './refreshCoverageAreas';

describe('refreshCoverageAreas', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('marks the searched ground stale once, however many batches arrive meanwhile', () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
    refreshCoverageAreas(queryClient, mission.id);
    refreshCoverageAreas(queryClient, mission.id);
    expect(invalidate).not.toHaveBeenCalled();

    vi.advanceTimersByTime(COVERAGE_REFRESH_MS);
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: missionKeys.coverageAreas(mission.id) });
  });

  it('refreshes again for a later batch', () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
    refreshCoverageAreas(queryClient, mission.id);
    vi.advanceTimersByTime(COVERAGE_REFRESH_MS);
    refreshCoverageAreas(queryClient, mission.id);
    vi.advanceTimersByTime(COVERAGE_REFRESH_MS);
    expect(invalidate).toHaveBeenCalledTimes(2);
  });
});
