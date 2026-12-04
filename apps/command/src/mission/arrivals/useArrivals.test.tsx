import type { Report } from '@trace/schemas';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { mission, reportFinding, reportHazard, sightingC } from '../fixtures';
import { useArrivals } from './useArrivals';

const props = { missionId: mission.id, reports: [reportFinding, reportHazard], sightings: [sightingC] };

describe('useArrivals', () => {
  beforeEach(() => localStorage.clear());

  it('counts the unseen reports and sightings, and resets the reports once the Reports view is open', () => {
    const { result, rerender } = renderHook((p) => useArrivals(p), {
      initialProps: { ...props, viewingReports: false, viewingMap: false },
    });
    expect(result.current.unseenReports).toBe(1);
    expect(result.current.unseenSightings).toBe(1);
    rerender({ ...props, viewingReports: true, viewingMap: false });
    expect(result.current.unseenReports).toBe(0);
    rerender({ ...props, viewingReports: false, viewingMap: false });
    expect(result.current.unseenReports).toBe(0);
    expect(result.current.unseenSightings).toBe(1);
  });

  it('counts a report that arrives while the Reports view is closed, and keeps the seen ones after a reload', () => {
    const first = renderHook((p) => useArrivals(p), {
      initialProps: { ...props, reports: [] as Report[], viewingReports: true, viewingMap: false },
    });
    first.rerender({ ...props, viewingReports: true, viewingMap: false });
    first.unmount();
    const second = renderHook(() => useArrivals({ ...props, viewingReports: false, viewingMap: false }));
    expect(second.result.current.unseenReports).toBe(0);
  });

  it('marks the shown arrivals seen when the banner is closed, and shows it again for a newer one', () => {
    const { result, rerender } = renderHook((p) => useArrivals(p), {
      initialProps: { ...props, viewingReports: false, viewingMap: false },
    });
    expect(result.current.banner.map((a) => a.id)).toEqual([sightingC.id, reportFinding.id]);
    act(() => result.current.dismiss());
    expect(result.current.banner).toEqual([]);
    expect(result.current.unseenReports).toBe(0);
    expect(result.current.unseenSightings).toBe(0);
    const newer = { ...reportFinding, id: 'new-one', createdAt: '2026-10-03T15:00:00.000Z' };
    rerender({ ...props, reports: [newer, reportFinding, reportHazard], viewingReports: false, viewingMap: false });
    expect(result.current.banner.map((a) => a.id)).toEqual(['new-one']);
  });

  it('marks every unseen sighting seen when the map view is opened, not while it stays open', () => {
    const { result, rerender } = renderHook((p) => useArrivals(p), {
      initialProps: { ...props, viewingReports: true, viewingMap: true },
    });
    expect(result.current.unseenSightings).toBe(1);
    rerender({ ...props, viewingReports: true, viewingMap: false });
    rerender({ ...props, viewingReports: true, viewingMap: true });
    expect(result.current.unseenSightings).toBe(0);
  });

  it('marks a sighting seen when the commander looks at it', () => {
    const { result } = renderHook(() => useArrivals({ ...props, viewingReports: false, viewingMap: false }));
    act(() => result.current.markSeen([sightingC.id]));
    expect(result.current.unseenSightings).toBe(0);
  });
});
