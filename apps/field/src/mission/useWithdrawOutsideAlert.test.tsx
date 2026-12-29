import { outOfPolygonMessage } from '@trace/domain';
import { QueryClient } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAlerts } from '../alerts';
import { assigned, MISSION_ID } from '../reports/fixtures';
import { useSession } from '../state/session';
import { TestProviders } from '../test/providers';
import { missionKeys } from './queries';
import { useWithdrawOutsideAlert } from './useWithdrawOutsideAlert';

const route = vi.hoisted(() => ({ path: '/map' }));
vi.mock('expo-router', () => ({ usePathname: () => route.path }));

const raise = (text = outOfPolygonMessage('ואדי צפוני')) =>
  useAlerts.getState().raise({ id: 'message-1', kind: 'message', title: 'הודעה חשובה מהמנהל', text, href: null });
const run = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(missionKeys.polygons(MISSION_ID), [{ id: assigned.polygonId, name: 'ואדי צפוני' }]);
  const wrapper = ({ children }: { children: ReactNode }) => <TestProviders client={client}>{children}</TestProviders>;
  renderHook(() => useWithdrawOutsideAlert(), { wrapper });
};

beforeEach(() => {
  route.path = '/map';
  useAlerts.setState(useAlerts.getInitialState());
  useSession.setState({
    ...useSession.getInitialState(),
    missionId: MISSION_ID,
    participation: assigned,
    outsidePolygon: true,
  });
});

describe('useWithdrawOutsideAlert (#1210)', () => {
  it('drops the message that the map already says, also when it comes later', () => {
    run();
    act(() => raise());
    expect(useAlerts.getState().alerts).toEqual([]);
  });

  it('keeps it on another screen, and while the phone does not know that it is outside', () => {
    route.path = '/reports';
    run();
    act(() => raise());
    expect(useAlerts.getState().alerts).toHaveLength(1);
    route.path = '/map';
    useSession.setState({ outsidePolygon: false });
    run();
    expect(useAlerts.getState().alerts).toHaveLength(1);
  });

  it('keeps every other message', () => {
    run();
    act(() => raise('חזרו לנקודת הכינוס'));
    expect(useAlerts.getState().alerts).toHaveLength(1);
  });
});
