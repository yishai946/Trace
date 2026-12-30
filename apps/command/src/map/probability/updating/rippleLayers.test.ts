import { describe, expect, it, vi } from 'vitest';
import { BANDS } from './bands';
import { addRipple, lightRipple, removeRipple, RIPPLE, rippleLayer } from './rippleLayers';

function fakeMap() {
  const layers = new Set<string>();
  const sources = new Set<string>();
  const spies = {
    getSource: (id: string) => (sources.has(id) ? {} : undefined),
    addSource: vi.fn((id: string) => void sources.add(id)),
    removeSource: (id: string) => void sources.delete(id),
    getLayer: (id: string) => (layers.has(id) ? {} : undefined),
    addLayer: vi.fn((layer: { id: string }) => void layers.add(layer.id)),
    removeLayer: (id: string) => void layers.delete(id),
    setPaintProperty: vi.fn(),
  };
  return { spies, layers, sources };
}

const empty: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

describe('the wave layers', () => {
  it('adds one layer a ring once, lights them and removes all of them', () => {
    const { spies, layers, sources } = fakeMap();
    const map = spies as never;
    addRipple(map, empty, 'amber');
    addRipple(map, empty, 'amber');
    expect(spies.addSource).toHaveBeenCalledTimes(1);
    expect(layers.size).toBe(BANDS);
    lightRipple(map, (band) => band);
    expect(spies.setPaintProperty).toHaveBeenCalledWith(rippleLayer(2), 'fill-opacity', 2);
    removeRipple(map);
    expect(layers.size).toBe(0);
    expect(sources.has(RIPPLE)).toBe(false);
  });
});
