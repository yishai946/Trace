import type { MapReport } from '@trace/map';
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

  it('opens the report nearest to the tap when two symbols overlap: the map hands the tap to either marker', () => {
    const onPress = vi.fn();
    const report: MapReport = { id: 'r1', position: [35, 31], hazard: false, time: '16:00' };
    const neighbour: MapReport = { ...report, id: 'r2', position: [35.0004, 31] };
    render(<ReportMarker report={report} reports={[report, neighbour]} selected={false} onPress={onPress} />, {
      wrapper: ThemeProvider,
    });

    marker.mock.lastCall?.[0].onPress({ nativeEvent: { lngLat: [35.0003, 31] } });

    expect(onPress).toHaveBeenCalledWith('r2');
  });
});
