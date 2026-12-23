import type { MapProvider } from '@trace/map';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mission } from '../fixtures';
import { RallyPointSection } from './RallyPointSection';

// The map needs WebGL; a stand-in reports a click at a fixed place.
vi.mock('../../map/MissionMap', () => ({
  MissionMap: ({ onMapClick }: { onMapClick?: (point: [number, number]) => void }) => (
    <button type="button" onClick={() => onMapClick?.([35.2, 31.8])}>
      לחיצה על המפה
    </button>
  ),
}));
vi.mock('../../map/PlaceSearch', () => ({ PlaceSearch: () => <input aria-label="חיפוש" /> }));

function setup(online: boolean) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <RallyPointSection mission={mission} provider={{} as MapProvider} themeId="night" online={online} />
    </QueryClientProvider>,
  );
}

describe('RallyPointSection', () => {
  it('shows the rally point of the mission and edits it by search or coordinates, with no map way', () => {
    setup(true);
    expect(screen.getByRole('region', { name: 'נקודת כינוס' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'עריכה' }));
    expect(screen.getByRole('tab', { name: 'חיפוש' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: 'מפה' })).toBeNull();
  });

  it('picks the point by a click on a map in a dialog, then asks to confirm', () => {
    setup(true);
    fireEvent.click(screen.getByRole('button', { name: 'עריכה' }));
    fireEvent.click(screen.getByRole('button', { name: 'בחירה על המפה' }));
    expect(screen.getByRole('button', { name: 'בחירת הנקודה' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'לחיצה על המפה' }));
    fireEvent.click(screen.getByRole('button', { name: 'בחירת הנקודה' }));
    expect(screen.getByRole('alertdialog', { name: 'אישור החלפת נקודת כינוס' })).toBeInTheDocument();
  });

  it('is read-only without a connection', () => {
    setup(false);
    expect(screen.getByText('אין חיבור לשרת. אפשר לשנות כשהחיבור יחזור.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'עריכה' })).toBeNull();
  });
});
