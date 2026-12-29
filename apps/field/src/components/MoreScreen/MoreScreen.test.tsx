import type { OwnParticipation } from '@trace/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MoreScreen } from '.';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const push = vi.hoisted(() => vi.fn());
const offline = vi.hoisted(() => ({ current: { status: 'ready', progress: { percent: 100 }, retry: vi.fn() } }));
vi.mock('expo-router', () => ({ useRouter: () => ({ push, navigate: push }) }));
vi.mock('../../navigation/navigate', () => ({ openScreen: (_router: unknown, to: unknown) => push(to) }));
vi.mock('../../auth', () => ({ useSearcherProfile: () => ({ data: { name: 'איתי מזרחי' } }) }));
vi.mock('../../offline/useOfflinePackage', () => ({ useOfflinePackage: () => offline.current }));
vi.mock('../SosButton', () => ({ SosButton: () => null }));
vi.mock('../NotificationBell', () => ({ NotificationBell: () => null }));
vi.mock('../FinishActivity', async () => {
  const { Text } = await import('react-native');
  return { FinishActivity: ({ variant }: { variant: string }) => <Text>{`finish ${variant}`}</Text> };
});

const participation = (status: OwnParticipation['status']): OwnParticipation => ({
  id: '00000000-0000-4000-8000-000000000002',
  callsign: 10,
  status,
  polygonId: null,
  taskStatus: null,
});
const renderIt = () =>
  render(
    <TestProviders>
      <MoreScreen />
    </TestProviders>,
  );

beforeEach(() => {
  push.mockClear();
  offline.current = { status: 'ready', progress: { percent: 100 }, retry: vi.fn() };
  useSession.setState({ participation: participation('available') });
});

describe('MoreScreen', () => {
  it('says who the searcher is, opens their screens and sets Finish Activity apart', () => {
    renderIt();
    expect(screen.getByText('איתי מזרחי, קריאה 10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^המסעות שלי/ }));
    fireEvent.click(screen.getByRole('button', { name: /^הפרופיל שלי/ }));
    expect(push.mock.calls).toEqual([['/my-missions'], ['/profile']]);
    expect(screen.getByRole('radiogroup', { name: 'ערכת צבעים' })).toBeInTheDocument();
    expect(screen.getByTestId('screen-footer')).toHaveTextContent('finish dangerOutline');
  });

  it('keeps no footer once the activity ended', () => {
    useSession.setState({ participation: participation('ended') });
    renderIt();
    expect(screen.queryByTestId('screen-footer')).not.toBeInTheDocument();
  });

  it.each([
    ['ready', 'מוכן, כולל מפת האזור'],
    ['downloading', 'בהורדה'],
  ])('tells the state of the offline data (%s)', (status, text) => {
    offline.current = { ...offline.current, status };
    renderIt();
    expect(screen.getByText(new RegExp(text))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^מידע ללא חיבור/ })).not.toBeInTheDocument();
  });

  it('retries a cut-off download from its row', () => {
    offline.current = { ...offline.current, status: 'interrupted' };
    renderIt();
    fireEvent.click(screen.getByRole('button', { name: /^מידע ללא חיבור/ }));
    expect(offline.current.retry).toHaveBeenCalledTimes(1);
  });
});
