import type { OwnScanRoute } from '@trace/schemas';
import { fromItm, toItm, type LngLat } from '@trace/geo';
import { beforeEach, describe, expect, it } from 'vitest';
import { saveStep } from '../../offline/store';
import { useSession } from '../../state/session';
import { nextReminder, noteRouteDeviation, useRouteReminder } from '.';

const missionId = '00000000-0000-4000-8000-000000000001';
const polygonId = '00000000-0000-4000-8000-0000000000a1';
const origin = toItm([35.123, 31.771]);
const at = (e: number, n: number): LngLat => fromItm({ easting: origin.easting + e, northing: origin.northing + n });
const own = (stale = false): OwnScanRoute => ({
  route: {
    polygonId,
    stale,
    route: {
      participantId: '00000000-0000-4000-8000-000000000004',
      route: { type: 'MultiLineString', coordinates: [[at(0, 0), at(300, 0)]] },
      walkSeconds: 600,
      lengthMeters: 300,
      meanGradePercent: 2,
    },
  },
});
const fixAt = ([longitude, latitude]: LngLat, timestamp = Date.now(), accuracy = 5) => ({
  coords: { longitude, latitude, accuracy },
  timestamp,
});
const searching = (taskStatus: 'searching' | 'paused' = 'searching') =>
  useSession.setState({
    missionId,
    participation: { id: 'p', callsign: 7, status: 'assigned', polygonId, taskStatus },
  });

describe('nextReminder', () => {
  it('shows once on leaving the route, and only again after coming back', () => {
    expect(nextReminder('none', 40)).toBe('none');
    expect(nextReminder('none', 80)).toBe('showing');
    expect(nextReminder('dismissed', 200)).toBe('dismissed');
    expect(nextReminder('dismissed', 45)).toBe('dismissed');
    expect(nextReminder('dismissed', 20)).toBe('none');
    expect(nextReminder('none', 60)).toBe('none');
    expect(nextReminder('showing', 30)).toBe('none');
  });
});

describe('noteRouteDeviation', () => {
  beforeEach(async () => {
    useRouteReminder.setState({ reminder: 'none' });
    await saveStep(missionId, 'scanRoute', { json: own() });
  });

  it('reminds a searcher far from their saved route, with no connection needed (#606)', async () => {
    searching();
    await noteRouteDeviation([fixAt(at(150, 10))]);
    expect(useRouteReminder.getState().reminder).toBe('none');
    await noteRouteDeviation([fixAt(at(150, 10), 1), fixAt(at(150, 90), 2)]);
    expect(useRouteReminder.getState().reminder).toBe('showing');
  });

  it('says nothing while paused, or by a route that is no longer current', async () => {
    searching('paused');
    await noteRouteDeviation([fixAt(at(150, 90))]);
    expect(useRouteReminder.getState().reminder).toBe('none');
    searching();
    await saveStep(missionId, 'scanRoute', { json: own(true) });
    await noteRouteDeviation([fixAt(at(150, 90))]);
    expect(useRouteReminder.getState().reminder).toBe('none');
  });

  it('is not moved by a coarse fix, which can jump far from the searcher', async () => {
    searching();
    await noteRouteDeviation([fixAt(at(150, 200), Date.now(), 80)]);
    expect(useRouteReminder.getState().reminder).toBe('none');
  });

  it('keeps a dismissed reminder through a pause, and starts over in another polygon or mission', async () => {
    searching();
    useRouteReminder.setState({ reminder: 'dismissed' });
    searching('paused');
    await noteRouteDeviation([fixAt(at(150, 90))]);
    searching();
    await noteRouteDeviation([fixAt(at(150, 90))]);
    expect(useRouteReminder.getState().reminder).toBe('dismissed');
    useSession.setState({
      participation: { id: 'p', callsign: 7, status: 'assigned', polygonId: missionId, taskStatus: 'searching' },
    });
    expect(useRouteReminder.getState().reminder).toBe('none');
    useRouteReminder.setState({ reminder: 'showing' });
    useSession.setState({ missionId: polygonId });
    expect(useRouteReminder.getState().reminder).toBe('none');
  });

  it('clears the reminder once the route is no longer current', async () => {
    searching();
    useRouteReminder.setState({ reminder: 'showing' });
    await saveStep(missionId, 'scanRoute', { json: own(true) });
    await noteRouteDeviation([fixAt(at(150, 90))]);
    expect(useRouteReminder.getState().reminder).toBe('none');
  });
});
