import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../../theme';
import { PointMarker } from '.';

const marker = vi.hoisted(() => vi.fn());
vi.mock('../../../map/provider', () => ({
  loadMapLibre: () => ({
    Marker: (props: { children: ReactNode }) => {
      marker(props);
      return props.children;
    },
  }),
}));

const show = (name: 'rally' | 'sighting') => {
  marker.mockClear();
  render(<PointMarker name={name} label="x" lngLat={[35, 31]} />, { wrapper: ThemeProvider });
  return marker.mock.lastCall?.[0];
};

describe('PointMarker', () => {
  it('hangs the sighting name above its point and the rally name below, so the two stay readable', () => {
    const sighting = show('sighting');
    const rally = show('rally');
    expect(sighting).toMatchObject({ anchor: 'bottom' });
    expect(rally).toMatchObject({ anchor: 'top' });
    expect(sighting.offset[1]).toBeGreaterThan(0);
    expect(rally.offset[1]).toBeLessThan(0);
  });
});
