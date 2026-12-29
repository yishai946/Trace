import { describe, expect, it, vi } from 'vitest';
import { openNotificationTarget, type NotificationNav } from './openNotificationTarget';

const nav = (): NotificationNav => ({
  openReport: vi.fn(),
  openSos: vi.fn(),
  openSosEntry: vi.fn(),
  openSighting: vi.fn(),
  setView: vi.fn(),
});

describe('openNotificationTarget', () => {
  it('opens the sighting itself, not only the map', () => {
    const n = nav();
    openNotificationTarget(n, { view: 'sighting', id: 's1' });
    expect(n.openSighting).toHaveBeenCalledWith('s1');
    expect(n.setView).not.toHaveBeenCalled();
  });

  it('opens a report, the Timeline for an SOS and a plain view', () => {
    const n = nav();
    openNotificationTarget(n, { view: 'reports', id: 'r1' });
    openNotificationTarget(n, { view: 'sos' });
    openNotificationTarget(n, { view: 'searchers' });
    expect(n.openReport).toHaveBeenCalledWith('r1');
    expect(n.openSos).toHaveBeenCalled();
    expect(n.setView).toHaveBeenCalledWith('searchers');
  });

  it('opens the entry of the SOS the notification names', () => {
    const n = nav();
    openNotificationTarget(n, { view: 'sos', id: 's1' });
    expect(n.openSosEntry).toHaveBeenCalledWith('s1');
    expect(n.openSos).not.toHaveBeenCalled();
  });
});
