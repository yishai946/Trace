import { render, screen } from '@testing-library/react';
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

describe('PointMarker', () => {
  it('centres the symbol on its point, named for screen readers', () => {
    render(<PointMarker name="rally" label="כינוס" lngLat={[35, 31]} />, { wrapper: ThemeProvider });
    expect(marker.mock.lastCall?.[0]).toMatchObject({ id: 'rally', lngLat: [35, 31] });
    expect(screen.getByRole('img', { name: 'כינוס' })).toBeTruthy();
  });
});
