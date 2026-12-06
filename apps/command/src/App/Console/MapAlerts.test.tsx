import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mission, participants } from '../../mission/fixtures';
import { MapAlerts } from './MapAlerts';
import type { ConsoleNav } from './useConsoleNav';
import type { MissionData } from './useMissionData';

const query = <T,>(data: T) => ({ data, isError: false, refetch: vi.fn() });

describe('MapAlerts', () => {
  it('opens the searcher of a warning through the console navigation, which clears an open polygon', () => {
    const [first] = participants;
    const low = { ...first, battery: { level: 5, charging: false, reportedAt: '2026-10-03T13:55:00.000Z' } };
    const data = {
      reports: query([]),
      sos: query([]),
      timeline: query([]),
      participants: query([low]),
      polygons: query([]),
    };
    const nav = { openSearcher: vi.fn(), setSelectedSearcherId: vi.fn() };
    render(
      <MapAlerts
        mission={mission}
        data={data as unknown as MissionData}
        nav={nav as unknown as ConsoleNav}
        arrivals={{ banner: [], toasts: [] } as never}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'פתח' }));
    expect(nav.openSearcher).toHaveBeenCalledWith(low.id);
    expect(nav.setSelectedSearcherId).not.toHaveBeenCalled();
  });
});
