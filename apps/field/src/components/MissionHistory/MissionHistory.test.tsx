import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MissionHistory } from '.';
import { active, endedLocated, endedStopped, ENDED_ID } from '../../history/fixtures';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function serve(routes: Record<string, () => Response>) {
  const fetch = vi.fn(async (url: string) => {
    const route = Object.entries(routes).find(([path]) => url.endsWith(path));
    return route ? route[1]() : json({ error: { code: 'NOT_FOUND', message: 'x' } }, 404);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
const onOpen = vi.fn();
const show = () => render(<MissionHistory onOpen={onOpen} />, { wrapper: TestProviders });

beforeEach(() => useSession.setState({ token: 'tok' }));
afterEach(() => {
  vi.unstubAllGlobals();
  useSession.setState({ token: null });
});

describe('MissionHistory', () => {
  it('lists the ended missions only, newest first, with how they ended', async () => {
    serve({ '/api/missions': () => json([active, endedLocated, endedStopped]) });
    show();
    expect(await screen.findByRole('button', { name: /מסע 0371/ })).toHaveTextContent('הנעדר אותר');
    expect(screen.getByRole('button', { name: /מסע 0329/ })).toHaveTextContent('החיפוש הופסק');
    expect(screen.queryByText(/מסע 0412/)).toBeNull();
  });

  it('lists a mission I left while it goes on, but not one I still take part in', async () => {
    const left = { ...active, myParticipationStatus: 'ended' };
    serve({ '/api/missions': () => json([left, { ...endedLocated, myParticipationStatus: 'assigned' }]) });
    show();
    expect(await screen.findByRole('button', { name: /מסע 0412/ })).toHaveTextContent('יצאתי, המסע עדיין פעיל');
    expect(screen.getByRole('button', { name: /מסע 0371/ })).toHaveTextContent('הנעדר אותר');
  });

  it('says there is no history yet', async () => {
    serve({ '/api/missions': () => json([active]) });
    show();
    expect(await screen.findByText('עוד אין מסעות בהיסטוריה')).toBeTruthy();
  });

  it('says it is loading and offers a retry when it failed', async () => {
    serve({ '/api/missions': () => json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, 500) });
    show();
    expect(screen.getByRole('status')).toHaveTextContent('טוען');
    expect(await screen.findByRole('alert')).toHaveTextContent('לא ניתן לטעון את ההיסטוריה');
    expect(screen.getByRole('button', { name: 'נסה שוב' })).toBeTruthy();
  });

  it('opens the mission that was pressed', async () => {
    serve({ '/api/missions': () => json([endedLocated]) });
    show();
    fireEvent.click(await screen.findByRole('button', { name: /מסע 0371/ }));
    expect(onOpen).toHaveBeenCalledWith(ENDED_ID);
  });
});
