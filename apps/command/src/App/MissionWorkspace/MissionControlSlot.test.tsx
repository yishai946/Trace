import type { MapProvider } from '@trace/map';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mission } from '../../mission/fixtures';
import { MissionControlSlot } from './MissionControlSlot';
import type { useEndLocated } from './useEndLocated';

vi.mock('../../map/PlaceSearch', () => ({ PlaceSearch: () => <span>חיפוש</span> }));

describe('MissionControlSlot', () => {
  it('forgets the chosen way when the panel closes, so the found-at marker does not outlive it', () => {
    const setWay = vi.fn();
    const control = {
      point: null,
      mode: 'map',
      busy: false,
      error: null,
      offline: false,
      setWay,
      setMode: vi.fn(),
      setPoint: vi.fn(),
      end: vi.fn(),
      stop: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      clearError: vi.fn(),
    } as unknown as ReturnType<typeof useEndLocated>;
    const view = render(
      <MissionControlSlot
        mission={mission}
        provider={{} as MapProvider}
        control={control}
        onPlaceFound={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(setWay).not.toHaveBeenCalled();
    view.unmount();
    expect(setWay).toHaveBeenCalledWith('stopped');
  });
});
