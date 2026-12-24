import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MapBanner } from '.';
import { useConnectivity } from '../../../connectivity';
import { useSession } from '../../../state/session';
import { TestProviders } from '../../../test/providers';
import { useRouteReminder } from '../../../tracking/routeDeviation';

vi.mock('expo-router', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const polygons = { isError: false, isFetching: false, data: [], refetch: vi.fn(), notUpToDate: false };
const show = () =>
  render(
    <MapBanner
      polygons={polygons}
      locatedWaiting={false}
      missionLocated={false}
      missionStopped={null}
      missionPaused={false}
    />,
    { wrapper: TestProviders },
  );

describe('MapBanner', () => {
  beforeEach(() => {
    useConnectivity.setState({ online: null });
    useSession.setState({ ...useSession.getInitialState(), token: 't', missionId: 'm' });
  });

  it('says what is saved on the phone while there is no connection', () => {
    useConnectivity.setState({ online: false });
    show();
    expect(screen.getByText(/אין חיבור\. המסלול, הדיווחים והתצפיות נשמרים בטלפון/)).toBeInTheDocument();
  });

  it('says nothing while online or before the connection is known', () => {
    useConnectivity.setState({ online: true });
    const { unmount } = show();
    expect(screen.queryByText(/אין חיבור/)).not.toBeInTheDocument();
    unmount();
    useConnectivity.setState({ online: null });
    show();
    expect(screen.queryByText(/אין חיבור/)).not.toBeInTheDocument();
  });

  it('reminds a searcher who left their scan route once, until they dismiss it (#606)', () => {
    useSession.setState({
      participation: { id: 'p', callsign: 7, status: 'assigned', polygonId: 'a', taskStatus: 'searching' },
    });
    useRouteReminder.setState({ reminder: 'showing' });
    show();
    expect(screen.getByText(/התרחקתם מהמסלול שלכם/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('הבנתי'));
    expect(useRouteReminder.getState().reminder).toBe('dismissed');
    expect(screen.queryByText(/התרחקתם מהמסלול שלכם/)).not.toBeInTheDocument();
  });

  it('does not remind a searcher who paused their search', () => {
    useSession.setState({
      participation: { id: 'p', callsign: 7, status: 'assigned', polygonId: 'a', taskStatus: 'paused' },
    });
    useRouteReminder.setState({ reminder: 'showing' });
    show();
    expect(screen.queryByText(/התרחקתם מהמסלול שלכם/)).not.toBeInTheDocument();
  });
});
