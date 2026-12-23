import type { Report } from '@trace/schemas';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { QueryWrapper, stubSeenServer, type SeenServer } from '../../testing/seenServer';
import { mission, reportFinding, reportHazard, sightingC } from '../fixtures';
import { useArrivals } from './useArrivals';

const props = { missionId: mission.id, reports: [reportFinding, reportHazard], sightings: [sightingC] };
type Input = Parameters<typeof useArrivals>[0];
const render = (initialProps: Input) =>
  renderHook((p: Input) => useArrivals(p), { initialProps, wrapper: QueryWrapper });
describe('useArrivals', () => {
  let server: SeenServer;
  beforeEach(() => {
    server = stubSeenServer();
  });

  it('counts the unseen reports and sightings, and resets the reports once the Reports view is open', async () => {
    const { result, rerender } = render({ ...props, viewingReports: false, viewingMap: false });
    await waitFor(() => expect(result.current.unseenReports).toBe(1));
    expect(result.current.unseenSightings).toBe(1);
    rerender({ ...props, viewingReports: true, viewingMap: false });
    await waitFor(() => expect(result.current.unseenReports).toBe(0));
    rerender({ ...props, viewingReports: false, viewingMap: false });
    expect(result.current.unseenReports).toBe(0);
    expect(result.current.unseenSightings).toBe(1);
  });

  it('shows nothing as new until the server says what was seen', async () => {
    const { result } = render({ ...props, viewingReports: false, viewingMap: false });
    expect(result.current.unseenReports).toBe(0);
    expect(result.current.banner).toEqual([]);
    await waitFor(() => expect(result.current.unseenReports).toBe(1));
  });

  it('keeps the seen ones after a reload, and in another browser', async () => {
    const first = render({ ...props, reports: [] as Report[], viewingReports: true, viewingMap: false });
    first.rerender({ ...props, viewingReports: true, viewingMap: false });
    await waitFor(() => expect(server.seen.has(reportFinding.id)).toBe(true));
    first.unmount();
    const second = render({ ...props, viewingReports: false, viewingMap: false });
    await waitFor(() => expect(second.result.current.unseenSightings).toBe(1));
    expect(second.result.current.unseenReports).toBe(0);
    expect(server.posts.every((post) => post.kind === 'seen' && post.missionId === mission.id)).toBe(true);
  });

  it('marks the shown arrivals seen when the banner is closed, and shows it again for a newer one', async () => {
    const { result, rerender } = render({ ...props, viewingReports: false, viewingMap: false });
    await waitFor(() => expect(result.current.banner.map((a) => a.id)).toEqual([sightingC.id, reportFinding.id]));
    act(() => result.current.dismiss());
    await waitFor(() => expect(result.current.banner).toEqual([]));
    expect(result.current.unseenReports).toBe(0);
    expect(result.current.unseenSightings).toBe(0);
    const newer = { ...reportFinding, id: 'new-one', createdAt: '2026-10-03T15:00:00.000Z' };
    rerender({ ...props, reports: [newer, reportFinding, reportHazard], viewingReports: false, viewingMap: false });
    expect(result.current.banner.map((a) => a.id)).toEqual(['new-one']);
  });

  it('marks every unseen sighting seen when the map view is opened, not while it stays open', async () => {
    const { result, rerender } = render({ ...props, viewingReports: true, viewingMap: true });
    await waitFor(() => expect(result.current.unseenSightings).toBe(1));
    rerender({ ...props, viewingReports: true, viewingMap: false });
    rerender({ ...props, viewingReports: true, viewingMap: true });
    await waitFor(() => expect(result.current.unseenSightings).toBe(0));
  });

  it('marks the sightings seen while the Sightings page is open', async () => {
    const { result, rerender } = render({ ...props, viewingReports: false, viewingMap: false });
    await waitFor(() => expect(result.current.unseenSightings).toBe(1));
    rerender({ ...props, viewingReports: false, viewingMap: false, viewingSightings: true });
    await waitFor(() => expect(result.current.unseenSightings).toBe(0));
  });

  it('marks a sighting seen when the commander looks at it', async () => {
    const { result } = render({ ...props, viewingReports: false, viewingMap: false });
    await waitFor(() => expect(result.current.unseenSightings).toBe(1));
    act(() => result.current.markSeen([sightingC.id]));
    await waitFor(() => expect(result.current.unseenSightings).toBe(0));
    await waitFor(() => expect(server.seen.has(sightingC.id)).toBe(true));
  });

  it('shows what is new when the server cannot be read, and keeps the session going', async () => {
    stubSeenServer({ fail: true });
    const { result } = render({ ...props, viewingReports: false, viewingMap: false });
    await waitFor(() => expect(result.current.unseenReports).toBe(1));
  });
});
