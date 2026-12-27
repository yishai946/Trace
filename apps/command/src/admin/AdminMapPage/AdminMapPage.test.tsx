import type { MapProvider } from '@trace/map';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminMissionItem } from '@trace/schemas';
import { AdminMapPage } from '.';

const ronit = (patch: object): AdminMissionItem => ({
  id: 'm1',
  name: 'מסע 0412',
  status: 'active',
  outcome: null,
  commander: { id: 'c1', name: 'רונית לוי' },
  createdAt: '2026-12-01T10:00:00.000Z',
  endedAt: null,
  searcherCount: 12,
  coverage: 58,
  lastKnownPoint: { position: { type: 'Point', coordinates: [35.1, 31.7] }, observedAt: '2026-12-01T09:00:00.000Z' },
  ...patch,
});

// The map needs WebGL; a stand-in shows one button per mission it was given.
vi.mock('./MissionsMap', () => ({
  MissionsMap: ({
    missions,
    onSelect,
  }: {
    missions: AdminMissionItem[];
    onSelect: (mission: AdminMissionItem) => void;
  }) => (
    <div>
      {missions.map((m) => (
        <button key={m.id} type="button" onClick={() => onSelect(m)}>
          {m.name}
        </button>
      ))}
    </div>
  ),
}));

function show(items: AdminMissionItem[]) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    async () =>
      new Response(JSON.stringify({ items, total: items.length, limit: 100, offset: 0 }), {
        headers: { 'content-type': 'application/json' },
      }),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdminMapPage provider={{} as MapProvider} themeId="night" />
    </QueryClientProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('AdminMapPage (UC-C30)', () => {
  it('puts only missions with a last known point on the map, and shows a mission when its dot is chosen', async () => {
    show([ronit({}), ronit({ id: 'm2', name: 'ללא נקודה', lastKnownPoint: null })]);
    fireEvent.click(await screen.findByRole('button', { name: 'מסע 0412' }));
    expect(screen.queryByRole('button', { name: 'ללא נקודה' })).toBeNull();
    expect(screen.getByRole('complementary', { name: 'המסע שנבחר' })).toHaveTextContent('רונית לוי');
    expect(screen.getByRole('complementary', { name: 'המסע שנבחר' })).toHaveTextContent('12 מחפשים');
  });

  it('says when no mission has a point', async () => {
    show([]);
    expect(await screen.findByText(/אין מסעות עם נקודת/)).toBeInTheDocument();
  });
});
