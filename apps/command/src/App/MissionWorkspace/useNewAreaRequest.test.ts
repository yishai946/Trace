import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useNewAreaRequest, type NewAreaKind } from './useNewAreaRequest';

const setup = (kind: NewAreaKind | null, divide: (() => void) | undefined = vi.fn()) => {
  const onHandled = vi.fn();
  renderHook(() => useNewAreaRequest({ kind, onHandled }, divide));
  return { divide, onHandled };
};

describe('useNewAreaRequest', () => {
  it('opens the division once and clears the request', () => {
    const { divide, onHandled } = setup('divide');
    expect(divide).toHaveBeenCalledOnce();
    expect(onHandled).toHaveBeenCalledOnce();
  });

  it('leaves a request to draw for the map, and does nothing without one', () => {
    for (const kind of ['draw', null] as const) {
      const { divide, onHandled } = setup(kind);
      expect(divide).not.toHaveBeenCalled();
      expect(onHandled).not.toHaveBeenCalled();
    }
  });
});
