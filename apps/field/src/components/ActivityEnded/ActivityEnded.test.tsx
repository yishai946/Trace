import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { themes } from '@trace/design';
import type { Mission } from '@trace/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActivityEnded } from '.';
import { usePreferences } from '../../state/preferences';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

vi.mock('../../auth', () => ({ useSearcherProfile: () => ({ data: { name: 'איתי מזרחי' } }) }));

afterEach(() => {
  vi.unstubAllGlobals();
  useSession.setState({ token: null });
  usePreferences.setState(usePreferences.getInitialState());
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const mission: Mission = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'מסע 0412',
  status: 'active',
  joinCode: 'K7-4Q2',
  commander: { name: 'ישי', phoneNumber: null },
  missingPerson: {
    name: 'נועם אברהם',
    age: 74,
    disappearedAt: null,
    description: null,
    additionalInfo: null,
    profile: EMPTY_MISSION_PROFILE,
    photoUrl: null,
  },
  rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
  lkp: null,
  located: null,
  stopped: null,
  createdAt: '2026-11-06T10:00:00.000Z',
  updatedAt: '2026-11-06T10:00:00.000Z',
};

describe('ActivityEnded', () => {
  it('tells a removed searcher that tracking stopped and offers to join again', () => {
    const onJoinAgain = vi.fn();
    render(<ActivityEnded mission={mission} removed onJoinAgain={onJoinAgain} onOpenMyMissions={() => {}} />, {
      wrapper: TestProviders,
    });

    expect(screen.getByRole('heading', { name: 'ההשתתפות הוסרה' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'המנהל הסיר אותך מהמסע' })).toBeInTheDocument();
    expect(screen.getByText(/מעקב הבטיחות נפסק/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'הצטרף שוב' }));
    expect(onJoinAgain).toHaveBeenCalled();
  });

  it('thanks a searcher who ended it and names the mission', () => {
    const onOpenMyMissions = vi.fn();
    render(
      <ActivityEnded mission={mission} removed={false} onJoinAgain={() => {}} onOpenMyMissions={onOpenMyMissions} />,
      { wrapper: TestProviders },
    );

    expect(screen.getByRole('heading', { name: 'הפעילות הסתיימה' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'תודה, איתי' })).toBeInTheDocument();
    expect(screen.getByText('מסע 0412, נועם אברהם')).toBeInTheDocument();
    expect(screen.queryByText(/הסיר/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'המסעות שלי' }));
    expect(onOpenMyMissions).toHaveBeenCalled();
  });

  it.each([
    ['ended_located', 'המנהל סיים את המסע כי הנעדר אותר.'],
    ['ended_stopped', 'המנהל הפסיק את החיפוש.'],
  ] as const)('says the mission ended (%s), not that the searcher was removed from it', (status, how) => {
    // Ending the mission from Command ends each activity first, so the phone sees the same end as a removal (#815).
    render(
      <ActivityEnded mission={{ ...mission, status }} removed onJoinAgain={() => {}} onOpenMyMissions={() => {}} />,
      { wrapper: TestProviders },
    );
    expect(screen.getByRole('heading', { name: 'המסע הסתיים' })).toBeInTheDocument();
    expect(screen.getByText(`${how} מעקב הבטיחות נפסק. ההשתתפות נשמרה בהיסטוריה.`)).toBeInTheDocument();
    expect(screen.queryByText(/הסיר|הוסרת/)).not.toBeInTheDocument();
  });

  it('does not offer to join a mission that is no longer active', () => {
    render(
      <ActivityEnded
        mission={{ ...mission, status: 'paused' }}
        removed
        onJoinAgain={() => {}}
        onOpenMyMissions={() => {}}
      />,
      { wrapper: TestProviders },
    );
    expect(screen.queryByRole('button', { name: 'הצטרף שוב' })).toBeNull();
    expect(screen.getByText('מעקב הבטיחות נפסק. ההשתתפות נשמרה בהיסטוריה.')).toBeInTheDocument();
  });

  it('shows how long I searched and how many reports and sightings I made', async () => {
    useSession.setState({ token: 'tok' });
    const fetch = vi.fn(async () => json({ searchSeconds: 7500, reportCount: 3, sightingCount: 1 }));
    vi.stubGlobal('fetch', fetch);
    render(<ActivityEnded mission={mission} removed={false} onJoinAgain={() => {}} onOpenMyMissions={() => {}} />, {
      wrapper: TestProviders,
    });

    expect(await screen.findByText('2:05 שעות')).toBeInTheDocument();
    expect(screen.getByText('סה״כ זמן חיפוש')).toBeInTheDocument();
    expect(screen.getByLabelText('דיווחים: 3')).toBeInTheDocument();
    expect(screen.getByLabelText('תצפיות: 1')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining(`/missions/${mission.id}/my-activity/summary`),
      expect.anything(),
    );
  });

  it('leaves the search time out when it was not counted, rather than show a wrong one', async () => {
    useSession.setState({ token: 'tok' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ searchSeconds: null, reportCount: 3, sightingCount: 1 })),
    );
    render(<ActivityEnded mission={mission} removed={false} onJoinAgain={() => {}} onOpenMyMissions={() => {}} />, {
      wrapper: TestProviders,
    });

    expect(await screen.findByLabelText('דיווחים: 3')).toBeInTheDocument();
    expect(screen.queryByText('סה״כ זמן חיפוש')).toBeNull();
  });

  it('says the summary could not be loaded and loads it again on request', async () => {
    useSession.setState({ token: 'tok' });
    const responses = [
      json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, 500),
      json({ searchSeconds: 30, reportCount: 0, sightingCount: 0 }),
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => responses.shift()),
    );
    render(<ActivityEnded mission={mission} removed={false} onJoinAgain={() => {}} onOpenMyMissions={() => {}} />, {
      wrapper: TestProviders,
    });

    expect(screen.getByRole('status')).toHaveTextContent('טוען');
    expect(await screen.findByText('לא ניתן לטעון את סיכום הפעילות')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'נסה שוב' }));
    expect(await screen.findByText('פחות מדקה')).toBeInTheDocument();
  });

  it.each(['night', 'day'] as const)('works in %s', (id) => {
    usePreferences.setState({ themePreference: id });
    render(<ActivityEnded mission={mission} removed={false} onJoinAgain={() => {}} onOpenMyMissions={() => {}} />, {
      wrapper: TestProviders,
    });
    expect(screen.getByRole('heading', { name: 'הפעילות הסתיימה' })).toBeInTheDocument();
    expect(screen.getByTestId('screen')).toHaveStyle({ backgroundColor: themes[id].color.surface });
  });
});
