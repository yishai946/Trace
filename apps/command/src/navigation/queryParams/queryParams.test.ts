import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useChoiceParam, useDateParam } from '.';

describe('query params', () => {
  it('keeps a choice in the address and leaves the default out', () => {
    const { result } = renderHook(() => useChoiceParam('status', ['all', 'new'], 'all'));
    const entries = window.history.length;
    act(() => result.current[1]('new'));
    expect(window.location.search).toBe('?status=new');
    expect(result.current[0]).toBe('new');
    act(() => result.current[1]('all'));
    expect(window.location.search).toBe('');
    expect(window.history.length).toBe(entries);
  });

  it('takes no value outside the set, and no date that is not a day', () => {
    window.history.replaceState(null, '', '/?status=other&from=yesterday');
    expect(renderHook(() => useChoiceParam('status', ['all', 'new'], 'all')).result.current[0]).toBe('all');
    expect(renderHook(() => useDateParam('from')).result.current[0]).toBe('');
  });
});
