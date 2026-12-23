import type { MapProvider } from '@trace/map';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mission } from '../fixtures';
import { RallyPointSection } from './RallyPointSection';

vi.mock('../../map/PlaceSearch', () => ({ PlaceSearch: () => <input aria-label="חיפוש" /> }));

function setup(online: boolean) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <RallyPointSection mission={mission} provider={{} as MapProvider} online={online} />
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

  it('is read-only without a connection', () => {
    setup(false);
    expect(screen.getByText('אין חיבור לשרת. אפשר לשנות כשהחיבור יחזור.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'עריכה' })).toBeNull();
  });
});
