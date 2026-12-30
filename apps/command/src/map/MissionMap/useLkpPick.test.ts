import { emptyMissionMapData } from '@trace/map';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { pickedLkp, useLkpPick } from './useLkpPick';

const data = {
  ...emptyMissionMapData,
  lkp: { id: 'lkp', position: [35, 31] as [number, number], time: '13:05' },
  lkpHistory: [{ id: 'old', position: [35.1, 31.1] as [number, number], time: '12:10' }],
};

describe('pickedLkp', () => {
  it('is the current point or a past one, and says which', () => {
    expect(pickedLkp(data, 'lkp')).toMatchObject({ time: '13:05', past: false });
    expect(pickedLkp(data, 'old')).toMatchObject({ time: '12:10', past: true });
  });

  it('is nothing before a click, or for a point that is gone', () => {
    expect(pickedLkp(data, null)).toBeNull();
    expect(pickedLkp(data, 'gone')).toBeNull();
  });
});

describe('useLkpPick', () => {
  it('returns the same setter between renders, so the map keeps the one it was given', () => {
    const { result, rerender } = renderHook(() => useLkpPick({ current: null }, false, data));
    const first = result.current;
    act(() => first('old'));
    rerender();
    expect(result.current).toBe(first);
  });
});
