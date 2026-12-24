import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useBoundaryEditRequest } from './useBoundaryEditRequest';

const setup = ({ id = 'p1' as string | null, selectedId = 'p1', canEdit = true } = {}) => {
  const request = { id, onHandled: vi.fn() };
  const polygon = { selectedId, startBoundaryEdit: vi.fn() };
  renderHook(() => useBoundaryEditRequest(request, polygon, canEdit));
  return { start: polygon.startBoundaryEdit, onHandled: request.onHandled };
};

describe('useBoundaryEditRequest', () => {
  it('starts editing the selected polygon once and clears the request', () => {
    const { start, onHandled } = setup();
    expect(start).toHaveBeenCalledTimes(1);
    expect(onHandled).toHaveBeenCalledTimes(1);
  });

  it('drops a request it cannot run now: another polygon selected, or no editing allowed', () => {
    for (const blocked of [setup({ selectedId: 'p2' }), setup({ canEdit: false })]) {
      expect(blocked.start).not.toHaveBeenCalled();
      expect(blocked.onHandled).toHaveBeenCalledTimes(1);
    }
  });

  it('does nothing without a request', () => {
    const { start, onHandled } = setup({ id: null });
    expect(start).not.toHaveBeenCalled();
    expect(onHandled).not.toHaveBeenCalled();
  });
});
