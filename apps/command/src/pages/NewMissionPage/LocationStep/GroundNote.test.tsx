import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroundNote } from './GroundNote';

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const renderNote = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GroundNote point={[35.2, 31.77]} />
    </QueryClientProvider>,
  );

describe('GroundNote', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the ground type worked out from the point', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply({ inferred: 'urban', reason: 'עירוני: 73% בנוי' }));
    renderNote();
    expect(screen.getByText('מחשב…')).toBeInTheDocument();
    expect(await screen.findByText('עירוני: 73% בנוי')).toBeInTheDocument();
  });

  it('says it will be known once the mission is open when no terrain is stored', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply({ inferred: null, reason: null }));
    renderNote();
    expect(await screen.findByText('ייקבע אחרי פתיחת המסע')).toBeInTheDocument();
  });

  it('shows nothing when the request fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply({ error: 'x' }, 500));
    const { container } = renderNote();
    await vi.waitFor(() => expect(screen.queryByText('מחשב…')).not.toBeInTheDocument());
    expect(container).toBeEmptyDOMElement();
  });
});
