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
const given: AdminMissionItem[][] = [];
vi.mock('./MissionsMap', () => ({
  MissionsMap: ({
    missions,
    onSelect,
  }: {
    missions: AdminMissionItem[];
    onSelect: (mission: AdminMissionItem) => void;
  }) => (
    <div ref={() => void given.push(missions)}>
      {missions.map((m) => (
        <button key={m.id} type="button" onClick={() => onSelect(m)}>
          {m.name}
        </button>
      ))}
    </div>
  ),
}));

function show(items: AdminMissionItem[], total = items.length) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    async () =>
      new Response(JSON.stringify({ items, total, limit: 100, offset: 0 }), {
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

  it('explains the dot colours in a legend', () => {
    show([]);
    const legend = screen.getByRole('list', { name: 'מקרא' });
    expect(legend).toHaveTextContent('פעיל');
    expect(legend).toHaveTextContent('מושהה');
    expect(legend).toHaveTextContent('הסתיים');
  });

  it('says when only the newest missions are shown', async () => {
    show([ronit({})], 130);
    expect(await screen.findByText('המפה כוללת את 1 המסעות האחרונים בלבד, מתוך 130.')).toBeInTheDocument();
  });

  it('says nothing about a limit when every mission is shown', async () => {
    show([ronit({})]);
    await screen.findByRole('button', { name: 'מסע 0412' });
    expect(screen.queryByText(/המפה כוללת/)).toBeNull();
  });

  it('keeps the same dots when one is chosen, so keyboard focus stays on it', async () => {
    show([ronit({})]);
    const dot = await screen.findByRole('button', { name: 'מסע 0412' });
    const before = given.at(-1);
    fireEvent.click(dot);
    expect(given.at(-1)).toBe(before);
  });

  it('says when no mission has a point', async () => {
    show([]);
    expect(await screen.findByText(/אין מסעות עם נקודת/)).toBeInTheDocument();
  });
});
