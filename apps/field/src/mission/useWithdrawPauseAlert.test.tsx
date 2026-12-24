import { MISSION_PAUSED_MESSAGE } from '@trace/domain';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAlerts } from '../alerts';
import { useWithdrawPauseAlert } from './useWithdrawPauseAlert';

const mission = vi.hoisted(() => ({ status: 'paused' }));
vi.mock('./queries', () => ({ useMission: () => ({ data: { status: mission.status } }) }));

const message = { kind: 'message', title: 'הודעה', href: null } as const;
const ids = () => useAlerts.getState().alerts.map((alert) => alert.id);

beforeEach(() => {
  mission.status = 'paused';
  useAlerts.setState(useAlerts.getInitialState());
  useAlerts.getState().raise({ ...message, id: 'other', text: 'התקדמו צפונה' });
  useAlerts.getState().raise({ ...message, id: 'paused', text: MISSION_PAUSED_MESSAGE });
});

describe('useWithdrawPauseAlert', () => {
  it('keeps the pause message while the mission is paused', () => {
    renderHook(() => useWithdrawPauseAlert());
    expect(ids()).toEqual(['paused', 'other']);
  });

  it('withdraws only the pause message once the mission goes on', () => {
    const { rerender } = renderHook(() => useWithdrawPauseAlert());
    mission.status = 'active';
    rerender();
    expect(ids()).toEqual(['other']);
  });
});
