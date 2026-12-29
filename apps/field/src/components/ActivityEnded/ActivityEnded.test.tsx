import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { themes } from '@trace/design';
import type { Mission } from '@trace/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActivityEnded } from '.';
import { usePreferences } from '../../state/preferences';
import { TestProviders } from '../../test/providers';

vi.mock('../../auth', () => ({ useSearcherProfile: () => ({ data: { name: 'איתי מזרחי' } }) }));

afterEach(() => usePreferences.setState(usePreferences.getInitialState()));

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

  it.each(['night', 'day'] as const)('works in %s', (id) => {
    usePreferences.setState({ themePreference: id });
    render(<ActivityEnded mission={undefined} removed={false} onJoinAgain={() => {}} onOpenMyMissions={() => {}} />, {
      wrapper: TestProviders,
    });
    expect(screen.getByRole('heading', { name: 'הפעילות הסתיימה' })).toBeInTheDocument();
    expect(screen.getByTestId('screen')).toHaveStyle({ backgroundColor: themes[id].color.surface });
  });
});
