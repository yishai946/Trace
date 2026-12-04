import type { GeoJSONStoreFeatures } from 'terra-draw';
import { describe, expect, it, vi } from 'vitest';
import { validatePolygon } from '.';

const polygon = (ring: [number, number][]): GeoJSONStoreFeatures => ({
  type: 'Feature',
  geometry: { type: 'Polygon', coordinates: [ring] },
  properties: { mode: 'polygon' },
});

const square: [number, number][] = [
  [0, 0],
  [0, 1],
  [1, 1],
  [1, 0],
  [0, 0],
];
const bowtie: [number, number][] = [
  [0, 0],
  [1, 1],
  [1, 0],
  [0, 1],
  [0, 0],
];

describe('validatePolygon', () => {
  it('accepts a simple polygon without a notice', () => {
    const onBlocked = vi.fn();
    expect(validatePolygon(onBlocked)(polygon(square), { updateType: 'commit' }).valid).toBe(true);
    expect(onBlocked).not.toHaveBeenCalled();
  });

  it('rejects a line that crosses another and says so', () => {
    const onBlocked = vi.fn();
    expect(validatePolygon(onBlocked)(polygon(bowtie), { updateType: 'commit' }).valid).toBe(false);
    expect(onBlocked).toHaveBeenCalledOnce();
  });

  it('does not check while the pointer moves', () => {
    const onBlocked = vi.fn();
    expect(validatePolygon(onBlocked)(polygon(bowtie), { updateType: 'provisional' }).valid).toBe(true);
    expect(onBlocked).not.toHaveBeenCalled();
  });
});
