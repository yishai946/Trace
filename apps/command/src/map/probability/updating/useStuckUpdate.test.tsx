import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProbabilityInfo } from '../info';
import { STUCK_AFTER_MS, useStuckUpdate } from './useStuckUpdate';

const info: ProbabilityInfo = {
  hasMap: true,
  updating: true,
  version: 1,
  origin: [34.78, 32.08],
  notices: [],
  radius95Meters: 1000,
  rangeRadiusMeters: 1200,
  rowProbability: 0.03,
  basis: null,
  calculatedAt: null,
  updatedAt: null,
  searchedShare: null,
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useStuckUpdate', () => {
  it('stops a calculation that does not end and says the map is not up to date', () => {
    const { result, rerender } = renderHook(useStuckUpdate, { initialProps: info });
    expect(result.current.updating).toBe(true);
    act(() => void vi.advanceTimersByTime(STUCK_AFTER_MS));
    expect(result.current.updating).toBe(false);
    expect(result.current.notices).toEqual([{ kind: 'warning', text: 'המפה לא עדכנית.' }]);
    rerender({ ...info, updating: false });
    rerender(info);
    expect(result.current.updating).toBe(true);
  });
});
