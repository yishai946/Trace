import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MapSheet } from '.';
import { useSession } from '../../../state/session';
import { TestProviders } from '../../../test/providers';

vi.mock('../../../permissions/devicePermissions', () => ({
  readPermissions: async () => ({ location: 'granted', backgroundLocation: 'granted', push: 'granted', camera: 'ask' }),
  requestPermission: async () => {},
}));
vi.mock('expo-router', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../../mission/useFinishActivity', () => ({
  useFinishActivity: () => ({ finish: vi.fn(), pending: false, error: null }),
}));
vi.mock('../../../location/useCurrentFix', () => ({
  useCurrentFix: () => ({ state: 'ready', fix: { position: [35.13, 31.78], accuracy: 5, at: 0 } }),
}));

const participation = {
  id: '00000000-0000-4000-8000-000000000002',
  callsign: 7,
  status: 'assigned',
  polygonId: '00000000-0000-4000-8000-0000000000a1',
  taskStatus: 'searching',
} as const;

const show = (missionEnded: boolean) =>
  render(
    <MapSheet assigned={participation} polygons={[]} hasMission missionPaused={false} missionEnded={missionEnded} />,
    {
      wrapper: TestProviders,
    },
  );

describe('MapSheet when the mission ended', () => {
  beforeEach(() =>
    useSession.setState({
      ...useSession.getInitialState(),
      token: 'tok',
      missionId: '00000000-0000-4000-8000-000000000001',
      participation,
    }),
  );

  it('offers "סיימתי פעילות" in the sheet, as the banner says', () => {
    show(true);
    fireEvent.click(screen.getByRole('button', { name: 'סיימתי פעילות…' }));
    expect(screen.getByRole('button', { name: /אישור|סיימתי/ })).toBeInTheDocument();
  });

  it('does not offer it while the mission goes on', () => {
    show(false);
    expect(screen.queryByRole('button', { name: 'סיימתי פעילות…' })).not.toBeInTheDocument();
  });
});
