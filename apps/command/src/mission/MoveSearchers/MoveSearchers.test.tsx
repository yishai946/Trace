import type { MissionPolygon, Participant } from '@trace/schemas';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../api';
import { participants } from '../fixtures';
import { missionKeys } from '../missionQueries';
import { MoveSearchers } from '.';

vi.mock('../../api', async (actual) => ({ ...(await actual()), apiRequest: vi.fn() }));
const request = vi.mocked(apiRequest);

const polygon = { id: 'a', missionId: 'm', name: 'א', status: 'active', coverage: 40 } as MissionPolygon;
const other = { ...polygon, id: 'b', name: 'ב', status: 'unassigned' } as MissionPolygon;

function open(change: Partial<Participant> = {}) {
  const [first] = participants;
  if (!first) throw new Error('No fixture searcher');
  const searcher: Participant = { ...first, status: 'assigned', offline: false, ...change };
  request.mockResolvedValue(undefined);
  const client = new QueryClient();
  client.setQueryData(missionKeys.sos('m'), []);
  client.setQueryDefaults(missionKeys.sos('m'), { staleTime: Infinity });
  render(
    <QueryClientProvider client={client}>
      <MoveSearchers polygon={polygon} polygons={[polygon, other]} assigned={[searcher]} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'העבר מחפשים…' }));
  return searcher;
}

describe('MoveSearchers (decision 140)', () => {
  afterEach(() => request.mockReset());

  it('shows how much was searched and sends nothing until somebody has somewhere to go', () => {
    open();
    expect(screen.getByText('נסרקו 40% מהאזור.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'שלח לאישור המחפשים' })).toBeDisabled();
  });

  it('sends the chosen move', async () => {
    const searcher = open();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`לאן להעביר את ${searcher.name}`) }));
    fireEvent.click(screen.getByRole('option', { name: 'חזרה לנקודת הכינוס' }));
    const send = screen.getByRole('button', { name: 'שלח לאישור המחפשים' });
    await vi.waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    await vi.waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        '/missions/m/moves',
        expect.objectContaining({ body: { moves: [{ participantId: searcher.id, polygonId: null }] } }),
      ),
    );
  });

  it('offers no move for an offline searcher', () => {
    open({ offline: true });
    expect(screen.getByText('לא מקוון, לא מועבר')).toBeInTheDocument();
  });
});
