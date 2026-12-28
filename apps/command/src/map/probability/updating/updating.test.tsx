import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProbabilityInfo } from '../info';
import { BANDS, bandFeatures } from './bands';
import { ARRIVAL_MS, useNewVersion } from './useNewVersion';
import { STUCK_AFTER_MS, useStuckUpdate } from './useStuckUpdate';
import { PERIOD_MS, waveOpacity } from './wave';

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

describe('the wave', () => {
  it('groups the cells into rings from the last known point out', () => {
    const cell = (lng: number) => ({
      q: 0,
      r: 0,
      p: 0.1,
      weight: 1,
      patch: 0,
      heat: 1,
      estimate: false,
      ring: [
        [lng, 32],
        [lng + 0.001, 32],
        [lng, 32.001],
      ] as [number, number][],
    });
    const { features } = bandFeatures([cell(34), cell(34.1)], [34, 32]);
    expect(features).toHaveLength(BANDS);
    expect(features[0]?.geometry.coordinates).toHaveLength(1);
    expect(features[BANDS - 1]?.geometry.coordinates).toHaveLength(1);
  });

  it('lights the near rings before the far ones', () => {
    expect(waveOpacity(0, PERIOD_MS * 0.2)).toBeGreaterThan(waveOpacity(BANDS - 1, PERIOD_MS * 0.2));
    expect(waveOpacity(BANDS - 1, PERIOD_MS * 0.8)).toBeGreaterThan(waveOpacity(0, PERIOD_MS * 0.8));
  });
});
