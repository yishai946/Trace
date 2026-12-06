import { describe, expect, it, vi } from 'vitest';
import { addActions } from './addActions';

const base = {
  access: { canToggleSighting: true },
  startAddSighting: vi.fn(),
  onRallyClose: vi.fn(),
};

describe('addActions', () => {
  it('starts a sighting; the last-seen switch lives in its form', () => {
    const startAddSighting = vi.fn();
    addActions({ ...base, startAddSighting }).onSighting?.();
    expect(startAddSighting.mock.calls).toEqual([[false]]);
  });

  it('offers nothing while sightings cannot change, and never a rally point', () => {
    const actions = addActions({ ...base, access: { canToggleSighting: false } });
    expect(actions).toEqual({ onSighting: undefined });
  });

  it('keeps one flow open: adding a sighting closes the rally panel', () => {
    const onRallyClose = vi.fn();
    addActions({ ...base, onRallyClose }).onSighting?.();
    expect(onRallyClose).toHaveBeenCalledOnce();
  });
});
