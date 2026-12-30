import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HistoryScreen } from '.';
import { active, ACTIVE_ID, activity, endedLocated, endedStopped, ENDED_ID } from '../../history/fixtures';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const failure = () => json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, 500);

function serve(missions: () => Response, mine: () => Response = () => json(activity)) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/summary')) return json({ searchSeconds: 2700, reportCount: 1, sightingCount: 1 });
      return url.endsWith('/my-activity') ? mine() : missions();
    }),
  );
}
const show = (missionId = ENDED_ID, onBack = () => {}, onRejoin = () => {}) =>
  render(<HistoryScreen missionId={missionId} onBack={onBack} onRejoin={onRejoin} />, { wrapper: TestProviders });
const left = { ...active, myParticipationStatus: 'ended' as const };

beforeEach(() => useSession.setState({ token: 'tok' }));
afterEach(() => {
  vi.unstubAllGlobals();
  useSession.setState({ token: null });
});

describe('HistoryScreen', () => {
  it('shows a mission read-only with its details and my own activity, and only a way back', async () => {
    serve(() => json([endedLocated]));
    const onBack = vi.fn();
    show(ENDED_ID, onBack);

    expect(await screen.findByText('מדרון חלק')).toBeTruthy();
    const panel = screen.getByRole('region', { name: 'צפייה במסע, קריאה בלבד' });
    expect(screen.getByRole('heading', { name: 'מסע 0371' })).toBeTruthy();
    expect(panel).toHaveTextContent('מאיר חדד');
    expect(panel).toHaveTextContent('חולצה כחולה');
    expect(panel).toHaveTextContent(/סימן קריאה.*4/);
    expect(panel).toHaveTextContent('פוליגון \u2068A\u2069');
    expect(panel.querySelectorAll('button')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /עריכה|שלח|התחל|סיום/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('shows a mission I left while it is active, with my search time and a way to join again', async () => {
    serve(() => json([left]));
    const onRejoin = vi.fn();
    show(ACTIVE_ID, () => {}, onRejoin);

    expect(await screen.findByText('45 דקות')).toBeTruthy();
    expect(screen.getByRole('region')).toHaveTextContent('יצאתי מהמסע. המסע עדיין פעיל');
    fireEvent.click(screen.getByRole('button', { name: 'הצטרף שוב' }));
    expect(onRejoin).toHaveBeenCalledWith(left.joinCode);
  });

  it('says joining waits while the mission I left is paused', async () => {
    serve(() => json([{ ...left, status: 'paused' }]));
    show(ACTIVE_ID);
    expect(await screen.findByText('אפשר להצטרף שוב כשהמסע יחזור לפעול.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'הצטרף שוב' })).toBeNull();
  });

  it('offers no joining again while I take part in another mission', async () => {
    useSession.setState({ missionId: ENDED_ID, participation: null });
    serve(() => json([left]));
    show(ACTIVE_ID);
    expect(await screen.findByText('45 דקות')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'הצטרף שוב' })).toBeNull();
    expect(screen.getByText('אפשר להצטרף שוב אחרי סיום הפעילות במסע הנוכחי.')).toBeTruthy();
    useSession.setState({ missionId: null });
  });

  it('says there was no activity of mine to show', async () => {
    serve(
      () => json([endedStopped]),
      () => json({ ...activity, reports: [], sightings: [] }),
    );
    show(endedStopped.id);
    expect(await screen.findByText('לא נשלחו דיווחים או תצפיות במסע הזה')).toBeTruthy();
  });

  it('says my activity could not be loaded and retries', async () => {
    serve(() => json([endedLocated]), failure);
    show();
    expect(await screen.findByText('לא ניתן לטעון את הפעילות שלך')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'נסה שוב' })).toBeTruthy();
  });

  it('says the history could not be loaded and retries', async () => {
    serve(failure);
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('לא ניתן לטעון את ההיסטוריה');
    expect(screen.getByRole('button', { name: 'נסה שוב' })).toBeTruthy();
  });

  it('says so when the mission is not in the history', async () => {
    serve(() => json([]));
    show();
    expect(await screen.findByText('המסע לא נמצא בהיסטוריה')).toBeTruthy();
  });
});
