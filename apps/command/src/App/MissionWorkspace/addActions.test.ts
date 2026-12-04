import { describe, expect, it, vi } from 'vitest';
import { addActions } from './addActions';

const base = {
  access: { canToggleSighting: true },
  rally: { blocked: null },
  sighting: { cancelAdd: vi.fn() },
  startAddSighting: vi.fn(),
  onRallyOpen: vi.fn(),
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

  it('offers no sighting while sightings cannot change, and no rally point while it is blocked', () => {
    const actions = addActions({ ...base, access: { canToggleSighting: false }, rally: { blocked: 'ended' } });
    expect(actions).toEqual({ onSighting: undefined, onLastSeen: undefined, onRallyPoint: undefined });
  });

  it('keeps one flow open: a sighting closes the rally panel, the rally panel ends adding', () => {
    const onRallyClose = vi.fn();
    const cancelAdd = vi.fn();
    const onRallyOpen = vi.fn();
    const actions = addActions({ ...base, onRallyOpen, onRallyClose, sighting: { cancelAdd } });
    actions.onSighting?.();
    expect(onRallyClose).toHaveBeenCalledOnce();
    actions.onRallyPoint?.();
    expect(cancelAdd).toHaveBeenCalledOnce();
    expect(onRallyOpen).toHaveBeenCalledOnce();
  });
});
