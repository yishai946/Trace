import { beforeEach, describe, expect, it } from 'vitest';
import { useAlerts, type FieldAlert } from '.';

const alert = (id: string, text = id): FieldAlert => ({ id, kind: 'details', title: 't', text, href: null });

beforeEach(() => useAlerts.setState(useAlerts.getInitialState()));

describe('useAlerts', () => {
  it('shows the newest alert first and keeps one alert per id', () => {
    const { raise } = useAlerts.getState();
    raise(alert('a'));
    raise(alert('b'));
    raise(alert('a', 'again'));
    expect(useAlerts.getState().alerts.map((a) => a.id)).toEqual(['a', 'b']);
    expect(useAlerts.getState().alerts[0]?.text).toBe('again');
  });

  it('dismisses one alert, and clears those of a mission', () => {
    const { raise, dismiss, clearMission } = useAlerts.getState();
    raise(alert('a'));
    raise(alert('b'));
    dismiss('a');
    expect(useAlerts.getState().alerts.map((a) => a.id)).toEqual(['b']);
    clearMission();
    expect(useAlerts.getState().alerts.map((a) => a.id)).toEqual([]);
  });

  it('dismisses every alert of one kind', () => {
    const { raise, dismissKind } = useAlerts.getState();
    raise({ ...alert('m1'), kind: 'message' });
    raise({ ...alert('m2'), kind: 'message' });
    raise(alert('d'));
    dismissKind('message');
    expect(useAlerts.getState().alerts.map((a) => a.id)).toEqual(['d']);
    dismissKind('lkp');
    expect(useAlerts.getState().alerts).toHaveLength(1);
  });

  it('raises no message alert while the messages screen is open, and other kinds still', () => {
    const { raise, setMessagesOpen } = useAlerts.getState();
    setMessagesOpen(true);
    raise({ ...alert('m1'), kind: 'message' });
    raise(alert('d'));
    expect(useAlerts.getState().alerts.map((a) => a.id)).toEqual(['d']);
    setMessagesOpen(false);
    raise({ ...alert('m2'), kind: 'message' });
    expect(useAlerts.getState().alerts.map((a) => a.id)).toEqual(['m2', 'd']);
  });
});
