import { describe, expect, it } from 'vitest';
import {
  mission,
  participants,
  reportFinding,
  reportLocated,
  sightingA,
  sightingB,
  sightingC,
  sosActive,
  sosClosed,
} from '../../mission/fixtures';
import { notificationFromEvent, resolvedNotificationId } from '.';

const missionId = mission.id;
const now = '2026-10-03T14:00:00.000Z';
const [searcher04] = participants;

describe('notificationFromEvent', () => {
  it('raises a critical notification for an active SOS, naming the sender, the message and the polygon', () => {
    const n = notificationFromEvent({ type: 'sos.saved', missionId, sos: sosActive }, now);
    expect(n).toMatchObject({
      id: `sos:${sosActive.id}`,
      kind: 'sos',
      severity: 'critical',
      target: { view: 'sos' },
      occurredAt: sosActive.activatedAt,
    });
    expect(n?.title).toContain('04 דנה כהן');
    expect(n?.detail).toContain('נפלתי, כאב ברגל');
    expect(n?.detail).toContain('ואדי צפוני');
  });

  it('raises nothing when an SOS is closed', () => {
    expect(notificationFromEvent({ type: 'sos.saved', missionId, sos: sosClosed }, now)).toBeNull();
  });

  it('raises a critical notification for a new "located" report that opens the report', () => {
    const n = notificationFromEvent({ type: 'report.saved', missionId, report: reportLocated }, now);
    expect(n).toMatchObject({
      id: `report:${reportLocated.id}`,
      kind: 'located',
      severity: 'critical',
      target: { view: 'reports', id: reportLocated.id },
    });
    expect(n?.detail).toContain(reportLocated.text);
  });

  it('raises nothing for a located report already handled, another type, or a commander report', () => {
    const handled = { ...reportLocated, status: 'handled' as const };
    expect(notificationFromEvent({ type: 'report.saved', missionId, report: handled }, now)).toBeNull();
    expect(notificationFromEvent({ type: 'report.saved', missionId, report: reportFinding }, now)).toBeNull();
    const own = { ...reportLocated, reportedBy: { role: 'commander' as const, name: 'ישי', callsign: null } };
    expect(notificationFromEvent({ type: 'report.saved', missionId, report: own }, now)).toBeNull();
  });

  it('raises an info notification for a searcher sighting that is still undecided, leading to the map', () => {
    const n = notificationFromEvent({ type: 'sighting.saved', missionId, sighting: sightingC }, now);
    expect(n).toMatchObject({
      id: `sighting:${sightingC.id}`,
      kind: 'sighting',
      severity: 'info',
      target: { view: 'map' },
    });
    expect(n?.title).toContain('3');
    expect(n?.detail).toContain('07 אלון שגיא');
  });

  it('raises nothing for a sighting the commander entered or already decided', () => {
    expect(notificationFromEvent({ type: 'sighting.saved', missionId, sighting: sightingA }, now)).toBeNull();
    expect(notificationFromEvent({ type: 'sighting.saved', missionId, sighting: sightingB }, now)).toBeNull();
    const decided = { ...sightingC, lkpDecision: 'accepted' as const };
    expect(notificationFromEvent({ type: 'sighting.saved', missionId, sighting: decided }, now)).toBeNull();
  });

  it('raises an info notification when a searcher joins, leading to the searchers view', () => {
    if (!searcher04) throw new Error('fixture');
    const n = notificationFromEvent({ type: 'participant.joined', missionId, participant: searcher04 }, now);
    expect(n).toMatchObject({
      id: `joined:${searcher04.id}`,
      kind: 'joined',
      severity: 'info',
      occurredAt: now,
      target: { view: 'searchers' },
    });
    expect(n?.detail).toBe('04 דנה כהן');
  });

  it('raises nothing for other events', () => {
    expect(notificationFromEvent({ type: 'report.deleted', missionId, reportId: reportLocated.id }, now)).toBeNull();
  });

  describe('resolvedNotificationId', () => {
    it('names the SOS notification when the SOS is closed, and nothing while it is active', () => {
      expect(resolvedNotificationId({ type: 'sos.saved', missionId, sos: sosClosed })).toBe(`sos:${sosClosed.id}`);
      expect(resolvedNotificationId({ type: 'sos.saved', missionId, sos: sosActive })).toBeNull();
    });

    it('names the report notification when the report is handled, no longer "located", or deleted', () => {
      const id = `report:${reportLocated.id}`;
      const handled = { ...reportLocated, status: 'handled' as const };
      expect(resolvedNotificationId({ type: 'report.saved', missionId, report: handled })).toBe(id);
      expect(
        resolvedNotificationId({ type: 'report.saved', missionId, report: { ...reportLocated, type: 'general' } }),
      ).toBe(id);
      expect(resolvedNotificationId({ type: 'report.deleted', missionId, reportId: reportLocated.id })).toBe(id);
      expect(resolvedNotificationId({ type: 'report.saved', missionId, report: reportLocated })).toBeNull();
    });

    it('names nothing for other events', () => {
      expect(resolvedNotificationId({ type: 'sighting.saved', missionId, sighting: sightingC })).toBeNull();
    });
  });
});
