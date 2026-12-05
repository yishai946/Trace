import type { MapProvider } from '@trace/map';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mission } from '../../mission/fixtures';
import { RallyPointSlot } from './RallyPointSlot';

vi.mock('../../map/PlacePicker', () => ({ PlacePicker: () => null }));

describe('RallyPointSlot', () => {
  it('drops a point that was chosen but not confirmed when the panel closes', () => {
    const rally = {
      mode: 'map' as const,
      setMode: vi.fn(),
      change: vi.fn(),
      pending: [35.2, 31.8] as [number, number],
      confirm: vi.fn(),
      cancel: vi.fn(),
      editing: true,
      startEditing: vi.fn(),
      stopEditing: vi.fn(),
      busy: false,
      error: null,
      saved: false,
      blocked: null,
      placesOnMap: true,
    };
    const { unmount } = render(
      <RallyPointSlot
        mission={mission}
        provider={{} as MapProvider}
        rally={rally}
        onPlaceFound={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(rally.stopEditing).not.toHaveBeenCalled();
    unmount();
    expect(rally.stopEditing).toHaveBeenCalledOnce();
  });
});
