import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MapNotice } from '.';
import type * as OwnScanRouteModule from '../../../mission/ownScanRoute';
import { useLiveFix } from '../../../location/useLiveFix';
import { useOwnScanRoute } from '../../../mission/ownScanRoute';
import { useMapFocus } from '../../MissionMap/mapFocus';
import { useSession } from '../../../state/session';
import { TestProviders } from '../../../test/providers';

vi.mock('expo-router', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../../location/useLiveFix', () => ({ useLiveFix: vi.fn() }));
vi.mock('../../../routeLog/useWalkedPoints', () => ({ useWalkedPoints: () => [] }));
vi.mock('../../../mission/ownScanRoute', async (importOriginal) => ({
  ...(await importOriginal<typeof OwnScanRouteModule>()),
  useOwnScanRoute: vi.fn(),
}));

const polygonId = 'a';
// A stripe 300 m long, running north from the point the searcher stands on.
const lineNorth: [number, number][] = Array.from({ length: 61 }, (_, i) => [35.1, 31.7 + i * 0.00004495]);
const routeOf = (stale = false) =>
  ({
    data: {
      route: {
        polygonId,
        stale,
        route: { participantId: 'p', route: { type: 'MultiLineString', coordinates: [lineNorth] } },
      },
    },
  }) as unknown as ReturnType<typeof useOwnScanRoute>;
const stand = (lng: number, lat: number) =>
  vi.mocked(useLiveFix).mockReturnValue({ position: [lng, lat], accuracy: 5, at: 1 });
const search = (taskStatus: 'searching' | 'paused') =>
  useSession.setState({
    participation: { id: 'p', callsign: 7, status: 'assigned', polygonId, taskStatus },
  });
const polygons = { isError: false, isFetching: false, data: [], refetch: vi.fn(), notUpToDate: false };
const show = () => render(<MapNotice polygons={polygons} locatedWaiting={false} />, { wrapper: TestProviders });

describe('the guidance along the scan route (#1032)', () => {
  beforeEach(() => {
    useSession.setState({ ...useSession.getInitialState(), token: 't', missionId: 'm' });
    vi.mocked(useOwnScanRoute).mockReturnValue(routeOf());
    stand(35.1, 31.7);
    search('searching');
  });

  it('tells a searcher on their route to walk on, with the progress', () => {
    show();
    expect(screen.getByText(/המשיכו ישר/)).toBeInTheDocument();
    expect(screen.getByText(/נשארו/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'התקדמות במסלול' })).toBeInTheDocument();
  });

  it('says how far and which way the route is, without a line, once they are away from it', () => {
    stand(35.1 + 0.002, 31.7005);
    show();
    expect(screen.getByText(/אתם .* מהמסלול/)).toBeInTheDocument();
    expect(screen.getByText(/בדקו שהדרך אליה פנויה/)).toBeInTheDocument();
  });

  it('asks the map to show the nearest point of the route, without drawing a way to it', () => {
    stand(35.1 + 0.002, 31.7005);
    show();
    fireEvent.click(screen.getByRole('button', { name: 'הצג על המפה את הנקודה הקרובה במסלול' }));
    const target = useMapFocus.getState().target;
    expect(target?.point[0]).toBeCloseTo(35.1, 3);
    expect(target?.seq).toBeGreaterThan(0);
  });

  it('has no button while the searcher is on the route', () => {
    show();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows nothing for a stale route or a paused search', () => {
    const none = () => expect(screen.queryByText(/נשארו/)).not.toBeInTheDocument();
    vi.mocked(useOwnScanRoute).mockReturnValue(routeOf(true));
    show();
    none();
    cleanup();
    vi.mocked(useOwnScanRoute).mockReturnValue(routeOf());
    search('paused');
    show();
    none();
  });

  it('says it has no precise position instead of guiding without one', () => {
    vi.mocked(useLiveFix).mockReturnValue(null);
    show();
    expect(screen.getByText('אין מיקום מדויק')).toBeInTheDocument();
    expect(screen.queryByText(/המשיכו ישר/)).not.toBeInTheDocument();
  });

  it('gives way to a warning, and returns once the searcher closed it (#1145)', () => {
    useSession.setState({ tracking: true, batteryLevel: 10 });
    show();
    expect(screen.getByText('הסוללה נמוכה')).toBeInTheDocument();
    expect(screen.queryByText(/המשיכו ישר/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'הבנתי' }));
    expect(screen.getByText(/המשיכו ישר/)).toBeInTheDocument();
  });
});
