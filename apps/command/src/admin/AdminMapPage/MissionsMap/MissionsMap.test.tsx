import type { MapProvider } from '@trace/map';
import type { AdminMissionItem } from '@trace/schemas';
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MissionsMap } from '.';

/** The map needs WebGL; this stand-in keeps the click handler and the dots, and reads a degree as a pixel. */
const fake = vi.hoisted(() => ({
  click: (_event: { point: { x: number; y: number } }) => {},
  dots: [] as HTMLElement[],
}));

vi.mock('maplibre-gl', () => ({
  Map: class {
    on(_type: 'click', handler: typeof fake.click) {
      fake.click = handler;
    }
    off() {}
    project([x, y]: [number, number]) {
      return { x, y };
    }
    remove() {}
  },
  Marker: class {
    constructor({ element }: { element: HTMLElement }) {
      fake.dots.push(element);
    }
    setLngLat() {
      return this;
    }
    addTo() {
      return this;
    }
    remove() {}
  },
}));
vi.mock('@trace/map', () => ({ emptyMissionMapData: {}, buildMapStyle: () => ({}) }));
vi.mock('../../../map/provider', () => ({ getWebTerrainSources: () => ({}) }));

const mission = (id: string, x: number): AdminMissionItem => ({
  id,
  name: id,
  status: 'active',
  outcome: null,
  commander: { id: 'c1', name: 'רונית לוי' },
  createdAt: '2026-12-01T10:00:00.000Z',
  endedAt: null,
  searcherCount: 1,
  coverage: null,
  lastKnownPoint: { position: { type: 'Point', coordinates: [x, 0] }, observedAt: '2026-12-01T09:00:00.000Z' },
});

const onSelect = vi.fn();
const show = () =>
  render(
    <MissionsMap
      provider={{} as MapProvider}
      themeId="night"
      missions={[mission('left', 0), mission('right', 10)]}
      onSelect={onSelect}
    />,
  );

beforeEach(() => {
  fake.dots.length = 0;
  onSelect.mockReset();
});

describe('MissionsMap', () => {
  it('opens the mission whose dot is closest to the tap', () => {
    show();
    fake.click({ point: { x: 2, y: 15 } });
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'left' }));
  });

  it('opens nothing for a tap away from every dot', () => {
    show();
    fake.click({ point: { x: 100, y: 100 } });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('keeps a keyboard press from reaching the map, which would read it as a tap in a corner', () => {
    show();
    const reachedMap = vi.fn();
    const canvas = document.createElement('div');
    canvas.addEventListener('click', reachedMap);
    canvas.append(...fake.dots);
    fake.dots[0]?.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    expect(reachedMap).not.toHaveBeenCalled();
  });

  it('opens a dot from the keyboard, and leaves a pointer click on it to the map', () => {
    show();
    fake.dots[1]?.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(onSelect).not.toHaveBeenCalled();
    fake.dots[1]?.dispatchEvent(new MouseEvent('click', { detail: 0 }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'right' }));
  });
});
