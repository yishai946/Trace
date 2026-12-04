import { renderHook } from '@testing-library/react';
import { BackHandler } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useBackTo } from '.';

afterEach(() => vi.restoreAllMocks());

function listen() {
  const remove = vi.fn();
  const add = vi.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove });
  return { add, remove };
}

describe('useBackTo', () => {
  it('takes over the back button and says it was handled', () => {
    const { add } = listen();
    const onBack = vi.fn();
    renderHook(() => useBackTo(onBack));
    const press = add.mock.calls[0]?.[1];
    expect(press?.({ type: 'hardwareBackPress', timeStamp: 0 })).toBe(true);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('leaves the default back alone while disabled, and lets go when it unmounts', () => {
    const { add, remove } = listen();
    renderHook(() => useBackTo(vi.fn(), false));
    expect(add).not.toHaveBeenCalled();
    const on = renderHook(() => useBackTo(vi.fn(), true));
    on.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
