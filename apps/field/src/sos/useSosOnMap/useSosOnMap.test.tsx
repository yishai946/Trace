import { QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSosOnMap } from '.';
import { missionKeys } from '../../mission/queries';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';
import { makeSos, SOS_ID } from '../fixtures';

const OTHER_ID = '00000000-0000-4000-8000-0000000005b2';
let client: QueryClient;
const list = (sos: ReturnType<typeof makeSos>[]) => client.setQueryData(missionKeys.sos(MISSION_ID), sos);
const show = () => {
  const wrapper = ({ children }: { children: ReactNode }) => <TestProviders client={client}>{children}</TestProviders>;
  return renderHook(() => useSosOnMap(), { wrapper }).result;
};

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => undefined)),
  );
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't',
    missionId: MISSION_ID,
    participation: assigned,
  });
});

describe('useSosOnMap', () => {
  it('leaves the map to the search without an own active SOS', () => {
    list([makeSos({ status: 'closed', closedAt: '2026-10-03T17:10:00.000Z' })]);
    expect(show().current.sos).toBeNull();
  });

  it('leaves alone the map of a searcher who waits for an assignment', () => {
    useSession.setState({ participation: { ...assigned, status: 'available', polygonId: null, taskStatus: null } });
    list([makeSos()]);
    expect(show().current.sos).toBeNull();
  });

  it('takes the map over until the searcher goes back to the search, and again for the next SOS', async () => {
    list([makeSos()]);
    const result = show();
    expect(result.current.sos?.id).toBe(SOS_ID);
    act(() => result.current.backToSearch());
    expect(result.current.sos).toBeNull();
    act(() => void list([makeSos({ id: OTHER_ID })]));
    await waitFor(() => expect(result.current.sos?.id).toBe(OTHER_ID));
  });
});
