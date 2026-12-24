import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../../theme';
import { ReportMarker } from '.';

const marker = vi.hoisted(() => vi.fn());
vi.mock('../../../map/provider', () => ({
  loadMapLibre: () => ({
    Marker: (props: { children: ReactNode }) => {
      marker(props);
      return props.children;
    },
  }),
}));

describe('ReportMarker', () => {
  it('opens its report from the press the map reports for the marker, as Android does', () => {
    const onPress = vi.fn();
    render(
      <ReportMarker
        report={{ id: 'r1', position: [35, 31], hazard: false, time: '16:00' }}
        selected={false}
        onPress={onPress}
      />,
      { wrapper: ThemeProvider },
    );

    marker.mock.lastCall?.[0].onPress();

    expect(onPress).toHaveBeenCalledWith('r1');
  });
});
