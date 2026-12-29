import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PolygonsSlot } from './PolygonsSlot';
import { mission, participants, polygonA } from '../../mission/fixtures';
import type { MissionData } from './useMissionData';

const query = <T,>(data: T) => ({ data, isError: false, refetch: vi.fn() });
const data = { polygons: query([polygonA]), participants: query(participants) } as unknown as MissionData;

const renderSlot = (status: 'active' | 'paused') => {
  const nav = { openNewArea: vi.fn(), openPolygonBoundary: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { enabled: false } } })}>
      <PolygonsSlot mission={{ ...mission, status }} operational data={data} nav={nav as never} onOpen={vi.fn()} />
    </QueryClientProvider>,
  );
  return nav;
};

describe('PolygonsSlot', () => {
  it('opens the map to draw a new area', () => {
    const nav = renderSlot('active');
    fireEvent.click(screen.getByRole('button', { name: 'אזור חדש' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'ציור ידני' }));
    expect(nav.openNewArea).toHaveBeenCalledWith('draw');
  });

  it('still assigns in a paused mission, but adds no areas (UC-C06)', () => {
    renderSlot('paused');
    expect(screen.queryByRole('button', { name: 'אזור חדש' })).toBeNull();
    expect(screen.getByRole('button', { name: `שבץ מחפש ל${polygonA.name}` })).toBeTruthy();
  });
});
