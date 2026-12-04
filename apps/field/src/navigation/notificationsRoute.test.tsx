import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NotificationsRoute from '../app/notifications';
import { useSession } from '../state/session';
import { TestProviders } from '../test/providers';

vi.mock('expo-router', () => ({
  useRouter: () => ({ back: vi.fn(), replace: vi.fn(), push: vi.fn(), canGoBack: () => true }),
  Redirect: ({ href }: { href: string }) => <p>{`redirect ${href}`}</p>,
}));

const missionId = '00000000-0000-4000-8000-000000000001';

beforeEach(() => useSession.setState({ ...useSession.getInitialState(), token: 't1', restored: true }));

describe('the notifications route', () => {
  it('goes back to the map when the searcher is in no mission', () => {
    useSession.setState({ missionId: null });
    render(<NotificationsRoute />, { wrapper: TestProviders });
    expect(screen.getByText('redirect /map')).toBeInTheDocument();
  });

  it('goes back to the map when the searcher is signed out', () => {
    useSession.setState({ token: null, missionId });
    render(<NotificationsRoute />, { wrapper: TestProviders });
    expect(screen.getByText('redirect /map')).toBeInTheDocument();
  });

  it('shows the notifications of the mission the searcher is in', () => {
    useSession.setState({ missionId });
    render(<NotificationsRoute />, { wrapper: TestProviders });
    expect(screen.getByText('אין התראות במסע הזה עדיין.')).toBeInTheDocument();
  });
});
