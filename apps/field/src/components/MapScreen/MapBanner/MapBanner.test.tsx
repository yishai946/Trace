import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MapBanner } from '.';
import { useConnectivity } from '../../../connectivity';
import { useSession } from '../../../state/session';
import { TestProviders } from '../../../test/providers';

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

  it('shows nothing while online or before the connection is known', () => {
    useConnectivity.setState({ online: true });
    const { container, rerender } = show();
    expect(container).toBeEmptyDOMElement();
    useConnectivity.setState({ online: null });
    rerender(
      <MapBanner
        polygons={polygons}
        locatedWaiting={false}
        missionLocated={false}
        missionStopped={null}
        missionPaused={false}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
