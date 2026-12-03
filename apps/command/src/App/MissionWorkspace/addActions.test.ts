import { describe, expect, it, vi } from 'vitest';
import { addActions } from './addActions';

describe('addActions', () => {
  it('starts a plain sighting or one that becomes the last-seen point', () => {
    const startAddSighting = vi.fn();
    const actions = addActions(true, false, startAddSighting, vi.fn());
    actions.onSighting?.();
    actions.onLastSeen?.();
    expect(startAddSighting.mock.calls).toEqual([[false], [true]]);
  });

  it('offers no sighting while sightings cannot change, and no rally point while it is blocked', () => {
    const actions = addActions(false, true, vi.fn(), vi.fn());
    expect(actions).toEqual({ onSighting: undefined, onLastSeen: undefined, onRallyPoint: undefined });
  });
});
