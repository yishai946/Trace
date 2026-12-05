import { describe, expect, it, vi } from 'vitest';
import { addActions } from './addActions';

const base = {
  access: { canToggleSighting: true },
  startAddSighting: vi.fn(),
  onRallyClose: vi.fn(),
};

describe('addActions', () => {
  it('starts a plain sighting or one that becomes the last-seen point', () => {
    const startAddSighting = vi.fn();
    const actions = addActions({ ...base, startAddSighting });
    actions.onSighting?.();
    actions.onLastSeen?.();
    expect(startAddSighting.mock.calls).toEqual([[false], [true]]);
  });

  it('offers nothing while sightings cannot change, and never a rally point', () => {
    const actions = addActions({ ...base, access: { canToggleSighting: false } });
    expect(actions).toEqual({ onSighting: undefined, onLastSeen: undefined });
  });

  it('keeps one flow open: adding a sighting closes the rally panel', () => {
    const onRallyClose = vi.fn();
    addActions({ ...base, onRallyClose }).onSighting?.();
    expect(onRallyClose).toHaveBeenCalledOnce();
  });
});
