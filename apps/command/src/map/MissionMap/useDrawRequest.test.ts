import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDrawRequest } from './useDrawRequest';

const setup = (requested: boolean, disabled: boolean) => {
  const onHandled = vi.fn();
  const start = vi.fn();
  renderHook(() => useDrawRequest({ requested, onHandled }, disabled, start));
  return { start, onHandled };
};

describe('useDrawRequest', () => {
  it('starts drawing once and clears the request', () => {
    const { start, onHandled } = setup(true, false);
    expect(start).toHaveBeenCalledOnce();
    expect(onHandled).toHaveBeenCalledOnce();
  });

  it('drops a request while drawing is off, and does nothing without one', () => {
    const blocked = setup(true, true);
    expect(blocked.start).not.toHaveBeenCalled();
    expect(blocked.onHandled).toHaveBeenCalledOnce();
    expect(setup(false, false).onHandled).not.toHaveBeenCalled();
  });
});
