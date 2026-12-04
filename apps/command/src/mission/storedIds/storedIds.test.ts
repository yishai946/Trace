import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { readIds } from '.';
import { useStoredIds } from './useStoredIds';

describe('useStoredIds', () => {
  it('keeps two adds of the same tick, stores them per mission and reads them again', () => {
    const { result, unmount } = renderHook(() => useStoredIds('seen', 'm1'));
    act(() => {
      result.current.add(['a']);
      result.current.add(['b']);
    });
    expect([...result.current.ids]).toEqual(['a', 'b']);
    expect([...readIds('seen', 'm1')]).toEqual(['a', 'b']);
    expect(readIds('seen', 'm2').size).toBe(0);
    unmount();
    expect([...renderHook(() => useStoredIds('seen', 'm1')).result.current.ids]).toEqual(['a', 'b']);
  });

  it('reads the record of another mission when it changes, and ignores unreadable storage', () => {
    localStorage.setItem('trace.command.seen.m3', '{not json');
    const { result, rerender } = renderHook(({ id }) => useStoredIds('seen', id), { initialProps: { id: 'm3' } });
    expect(result.current.ids.size).toBe(0);
    localStorage.setItem('trace.command.seen.m4', JSON.stringify(['x', 5]));
    rerender({ id: 'm4' });
    expect([...result.current.ids]).toEqual(['x']);
  });
});
