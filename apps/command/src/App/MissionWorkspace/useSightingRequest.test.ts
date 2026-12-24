import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSightingRequest } from './useSightingRequest';

describe('useSightingRequest', () => {
  it('opens the sighting once and clears the request', () => {
    const show = vi.fn();
    const onHandled = vi.fn();
    const request = { id: 's1', fromList: false };
    renderHook(() => useSightingRequest({ request, show, onHandled }));
    expect(show).toHaveBeenCalledTimes(1);
    expect(show).toHaveBeenCalledWith(request);
    expect(onHandled).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a request', () => {
    const show = vi.fn();
    renderHook(() => useSightingRequest({ request: null, show, onHandled: vi.fn() }));
    expect(show).not.toHaveBeenCalled();
  });
});
