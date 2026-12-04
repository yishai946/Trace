import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SENT_NOTICE_MS, usePendingReports, WAITED_MS } from '.';
import { enqueue, flushOutbox } from '../../outbox';
import { forgetDropped } from '../../outbox/dropped';

const missionId = '00000000-0000-4000-8000-000000000001';
const report = (id: string, type: string) => ({
  id,
  type,
  text: 'ראיתי',
  position: { type: 'Point', coordinates: [35.13, 31.78] },
  accuracy: null,
  reportedAt: '2026-10-03T10:01:00.000Z',
});
const ID_1 = '0190a3b2-7c4e-7a10-8a5e-3f2d1c0b9a81';
const ID_2 = '0190a3b2-7c4e-7a10-8a5e-3f2d1c0b9a82';

describe('usePendingReports', () => {
  afterEach(() => {
    vi.useRealTimers();
    forgetDropped();
  });

  it('counts the reports that wait and tells whether one says the missing person was located', async () => {
    const { result } = renderHook(() => usePendingReports(missionId));
    await waitFor(() => expect(result.current).toEqual({ count: 0, sentCount: 0, located: false, items: [] }));

    await act(() => enqueue({ kind: 'report', missionId, payloads: [report(ID_1, 'hazard')], ids: [ID_1] }));
    await waitFor(() => expect(result.current).toMatchObject({ count: 1, located: false }));

    await act(() => enqueue({ kind: 'report', missionId, payloads: [report(ID_2, 'located')], ids: [ID_2] }));
    await waitFor(() => expect(result.current).toMatchObject({ count: 2, located: true }));
    expect(result.current.items.map((item) => item.id)).toEqual([ID_1, ID_2]);
  });

  it('counts a payload that is not a valid report but lists only the valid ones', async () => {
    await enqueue({ kind: 'report', missionId, payloads: [{ nonsense: true }], ids: [ID_1] });
    await enqueue({ kind: 'report', missionId, payloads: [report(ID_2, 'hazard')], ids: [ID_2] });
    const { result } = renderHook(() => usePendingReports(missionId));
    await waitFor(() => expect(result.current.count).toBe(2));
    expect(result.current.items.map((item) => item.id)).toEqual([ID_2]);
  });

  it('updates after a send, and ignores other missions and photos', async () => {
    await enqueue({ kind: 'report', missionId: 'other', payloads: [report(ID_1, 'located')], ids: [ID_1] });
    await enqueue({ kind: 'report-photo', missionId, payloads: [{}] });
    await enqueue({ kind: 'report', missionId, payloads: [report(ID_2, 'located')], ids: [ID_2] });
    const { result } = renderHook(() => usePendingReports(missionId));
    await waitFor(() => expect(result.current).toMatchObject({ count: 1, located: true }));

    await act(() => flushOutbox({ report: { batchSize: 1, send: async () => 'sent' } }));
    await waitFor(() => expect(result.current).toEqual({ count: 0, sentCount: 0, located: false, items: [] }));
  });

  it('has nothing without a mission', async () => {
    const { result } = renderHook(() => usePendingReports(null));
    expect(result.current).toEqual({ count: 0, sentCount: 0, located: false, items: [] });
  });

  describe('reports that waited and were sent', () => {
    const waitThenFlush = async (outcome: 'sent' | 'drop-batch', fakeTimers = false) => {
      const now = Date.now();
      await enqueue({ kind: 'report', missionId, payloads: [report(ID_1, 'hazard')], ids: [ID_1] });
      const { result } = renderHook(() => usePendingReports(missionId));
      await waitFor(() => expect(result.current.count).toBe(1));
      // The notice's timer is faked only once the wait for the first load is over.
      if (fakeTimers) vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const later = vi.spyOn(Date, 'now').mockReturnValue(now + WAITED_MS + 1);
      await act(() => flushOutbox({ report: { batchSize: 1, send: async () => outcome } }));
      later.mockRestore();
      return result;
    };

    it('counts one that left the queue after waiting, for a while only', async () => {
      const result = await waitThenFlush('sent', true);
      await vi.waitFor(() => expect(result.current.sentCount).toBe(1));
      await act(async () => void vi.advanceTimersByTime(SENT_NOTICE_MS));
      expect(result.current.sentCount).toBe(0);
    });

    it('counts several together', async () => {
      await enqueue({ kind: 'report', missionId, payloads: [report(ID_1, 'hazard')], ids: [ID_1] });
      await enqueue({ kind: 'report', missionId, payloads: [report(ID_2, 'hazard')], ids: [ID_2] });
      const { result } = renderHook(() => usePendingReports(missionId));
      await waitFor(() => expect(result.current.count).toBe(2));
      const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + WAITED_MS + 1);
      await act(() => flushOutbox({ report: { batchSize: 5, send: async () => 'sent' } }));
      later.mockRestore();
      await waitFor(() => expect(result.current.sentCount).toBe(2));
    });

    it('does not count one the server refused for good', async () => {
      const result = await waitThenFlush('drop-batch');
      await waitFor(() => expect(result.current.count).toBe(0));
      expect(result.current.sentCount).toBe(0);
    });

    it('does not count one that was sent right away', async () => {
      const { result } = renderHook(() => usePendingReports(missionId));
      await act(() => enqueue({ kind: 'report', missionId, payloads: [report(ID_1, 'hazard')], ids: [ID_1] }));
      await waitFor(() => expect(result.current.count).toBe(1));
      await act(() => flushOutbox({ report: { batchSize: 1, send: async () => 'sent' } }));
      await waitFor(() => expect(result.current.count).toBe(0));
      expect(result.current.sentCount).toBe(0);
    });
  });
});
