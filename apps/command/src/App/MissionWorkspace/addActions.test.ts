import { describe, expect, it, vi } from 'vitest';
import { addActions } from './addActions';

const base = {
  access: { canToggleSighting: true, canEditPolygons: true },
  startAddSighting: vi.fn(),
  smartSplit: { hasMap: true, start: vi.fn() },
};

describe('addActions', () => {
  it('starts a sighting; the last-seen switch lives in its form', () => {
    const startAddSighting = vi.fn();
    addActions({ ...base, startAddSighting }).onSighting?.();
    expect(startAddSighting).toHaveBeenCalledOnce();
  });

  it('offers nothing while nothing can change, and never a rally point', () => {
    const access = { canToggleSighting: false, canEditPolygons: false };
    expect(addActions({ ...base, access })).toEqual({
      onSighting: undefined,
      onSmartSplit: undefined,
    });
  });

  it('opens the smart split only with a probability map and when areas can change', () => {
    const start = vi.fn();
    addActions({ ...base, smartSplit: { hasMap: true, start } }).onSmartSplit?.();
    expect(start).toHaveBeenCalledOnce();
    expect(addActions({ ...base, smartSplit: { hasMap: false, start } }).onSmartSplit).toBeUndefined();
    const access = { canToggleSighting: true, canEditPolygons: false };
    expect(addActions({ ...base, access }).onSmartSplit).toBeUndefined();
  });
});
