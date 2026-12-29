import { QueryClient } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReadReceipt } from '.';
import { MISSION_ID } from '../../reports/fixtures';
import { useSession } from '../../state/session';
import { makeMessage } from '../fixtures';

const fetchMock = vi.fn(() => Promise.reject(new TypeError('offline')));

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  useSession.setState({ ...useSession.getInitialState(), token: 't1', restored: true, missionId: MISSION_ID });
});
afterEach(() => vi.unstubAllGlobals());

const mount = (message: ReturnType<typeof makeMessage> | null) => {
  const client = new QueryClient();
  return renderHook(() => useReadReceipt(client, message));
};

describe('useReadReceipt', () => {
  it('reports an unread message once', () => {
    const { rerender } = mount(makeMessage());
    rerender();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports nothing without a message or for one already read', () => {
    mount(null);
    mount(makeMessage({ status: 'read', readAt: '2026-10-03T17:00:00.000Z' }));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
