import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MapScreen from '../app/(mission)/map';
import { ActiveSosBar } from '../components/ActiveSosBar';
import { missionKeys } from '../mission/queries';
import { assigned, MISSION_ID } from '../reports/fixtures';
import { makeSos } from '../sos/fixtures';
import { useSession } from '../state/session';
import { TestProviders } from '../test/providers';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('expo-router', () => ({ useRouter: () => router, usePathname: () => '/map', useIsFocused: () => true }));
vi.mock('../permissions/devicePermissions', () => ({
  readPermissions: async () => ({ location: 'granted', backgroundLocation: 'granted', push: 'granted', camera: 'ask' }),
  requestPermission: async () => {},
}));
vi.mock('../mission/useFinishActivity', () => ({
  useFinishActivity: () => ({ finish: vi.fn(), pending: false, error: null }),
}));
vi.mock('../location/useOwnPosition', () => ({ useOwnPosition: () => null }));
vi.mock('../location/useLiveFix', () => ({ useLiveFix: () => null }));
vi.mock('../location/useCurrentFix', () => ({ useCurrentFix: () => ({ state: 'locating', fix: null }) }));

let sosNumber = 0;
beforeEach(() => {
  router.push.mockClear();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => undefined)),
  );
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't',
    restored: true,
    missionId: MISSION_ID,
    participation: { ...assigned, taskStatus: 'searching' },
  });
});

const show = () => {
  sosNumber += 1;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // Another SOS in every test: going back to the search is remembered by the SOS.
  const id = `00000000-0000-4000-8000-00000000050${sosNumber}`;
  client.setQueryData(missionKeys.sos(MISSION_ID), [makeSos({ id })]);
  return render(
    <TestProviders client={client}>
      <MapScreen />
      <ActiveSosBar />
    </TestProviders>,
  );
};

describe('the map during an SOS (#1151)', () => {
  it('says the SOS is active and offers the calls in place of the search actions', () => {
    useSession.setState({ outsidePolygon: true });
    show();
    expect(screen.getAllByText(/SOS פעיל/)).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'צריך עזרה? התקשר' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'התקשר לחירום 100' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'השהה' })).not.toBeInTheDocument();
    expect(screen.queryByText('יצאת מגבול הפוליגון')).not.toBeInTheDocument();
  });

  it('is one tap from the screen that closes the SOS', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'פרטי ה-SOS וסגירתו' }));
    expect(router.push).toHaveBeenCalledWith('/sos', expect.anything());
  });

  it('gives the search actions and the other notices back, and keeps the SOS in the bar above the tabs', () => {
    useSession.setState({ outsidePolygon: true });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'לפעולות החיפוש' }));
    expect(screen.getByRole('button', { name: 'תצפית בנעדר' })).toBeInTheDocument();
    expect(screen.getByText('טוען את אזור המסע…')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /SOS פעיל/ })).toBeInTheDocument();
  });
});
