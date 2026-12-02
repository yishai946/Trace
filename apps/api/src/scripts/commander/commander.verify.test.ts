import type { Message, Participant, Report, Sighting, Sos } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { verifyAck, verifyLocation, verifyReport, verifySearcher, verifySighting, verifySos } from './commander.verify';

const sos = (callsign: number, status: string) => ({ status, sender: { callsign } }) as Sos;
const message = (urgency: string, status: string) =>
  ({ urgency, sentAt: '2026-01-01T00:00:00Z', recipients: [{ callsign: 4, status }] }) as Message;

describe('verify', () => {
  it('finds an active SOS, from the callsign asked', () => {
    expect(verifySos([sos(4, 'active')], 4).ok).toBe(true);
    expect(verifySos([sos(4, 'closed')], 4).ok).toBe(false);
    expect(verifySos([sos(4, 'active')], 5).ok).toBe(false);
  });
  it('needs the photo on a report', () => {
    const report = (hasPhoto: boolean) => ({ hasPhoto, reportedBy: { callsign: 4 } }) as Report;
    expect(verifyReport([report(true)], 4).ok).toBe(true);
    expect(verifyReport([report(false)], 4)).toEqual({ ok: false, reason: 'the report arrived without its photo' });
  });
  it('wants a critical message acknowledged, not just read', () => {
    expect(verifyAck([message('critical', 'read')], 4).ok).toBe(false);
    expect(verifyAck([message('critical', 'acknowledged')], 4).ok).toBe(true);
    expect(verifyAck([message('normal', 'read')], 4).ok).toBe(true);
  });
  it('needs a position and route points', () => {
    const p = (position: object | null) => ({ callsign: 4, position }) as Participant;
    expect(verifyLocation(p(null), 3).ok).toBe(false);
    expect(verifyLocation(p({}), 0).ok).toBe(false);
    expect(verifyLocation(p({}), 3).ok).toBe(true);
  });
  it('counts a sighting from a searcher, not from the commander', () => {
    const sighting = (role: string) => ({ reportedBy: { role, callsign: role === 'searcher' ? 4 : null } }) as Sighting;
    expect(verifySighting([sighting('searcher')], 4).ok).toBe(true);
    expect(verifySighting([sighting('commander')]).ok).toBe(false);
  });
  it('judges the critical message even when a later one was sent', () => {
    const later = { ...message('normal', 'sent'), sentAt: '2026-01-02T00:00:00Z' };
    expect(verifyAck([message('critical', 'acknowledged'), later], 4).ok).toBe(true);
  });
  it('skips a critical message sent to another searcher', () => {
    const other = {
      ...message('critical', 'sent'),
      recipients: [{ callsign: 5, status: 'sent' }],
      sentAt: '2026-01-02T00:00:00Z',
    } as Message;
    expect(verifyAck([message('critical', 'acknowledged'), other], 4).ok).toBe(true);
  });
  it('matches the searcher by status or task status', () => {
    const p = { callsign: 4, status: 'assigned', taskStatus: 'searching' } as Participant;
    expect(verifySearcher(p, 'searching').ok).toBe(true);
    expect(verifySearcher(p, 'paused').ok).toBe(false);
  });
});
