import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAddSightingRequest } from './useAddSightingRequest';

describe('useAddSightingRequest', () => {
  it('opens the form once for a request and clears it', () => {
    const start = vi.fn();
    const onHandled = vi.fn();
    const { rerender } = renderHook((p) => useAddSightingRequest(p), {
      initialProps: { requested: true, start, onHandled },
    });
    rerender({ requested: false, start, onHandled });
    expect(start).toHaveBeenCalledOnce();
    expect(onHandled).toHaveBeenCalledOnce();
  });

  it('drops a request that cannot run now', () => {
    const onHandled = vi.fn();
    renderHook(() => useAddSightingRequest({ requested: true, start: undefined, onHandled }));
    expect(onHandled).toHaveBeenCalledOnce();
  });

  it('does nothing without a request', () => {
    const start = vi.fn();
    const onHandled = vi.fn();
    renderHook(() => useAddSightingRequest({ requested: false, start, onHandled }));
    expect(start).not.toHaveBeenCalled();
    expect(onHandled).not.toHaveBeenCalled();
  });
});
