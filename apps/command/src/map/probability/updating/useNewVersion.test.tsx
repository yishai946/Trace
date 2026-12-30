import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARRIVAL_MS, useNewVersion } from './useNewVersion';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useNewVersion', () => {
  it('points out a replaced map for a moment, and not the first one', () => {
    const { result, rerender } = renderHook(useNewVersion, { initialProps: null as number | null });
    rerender(1);
    expect(result.current).toBe(false);
    rerender(2);
    expect(result.current).toBe(true);
    act(() => void vi.advanceTimersByTime(ARRIVAL_MS));
    expect(result.current).toBe(false);
  });
});
