import { describe, expect, it } from 'vitest';
import { activeSeconds } from '.';

const at = (time: string) => new Date(`2026-10-03T${time}Z`);

describe('activeSeconds', () => {
  it('counts from joining until the activity ended', () => {
    const events = [
      { type: 'participant.joined', occurredAt: at('10:00:00') },
      { type: 'participant.ended', occurredAt: at('11:30:15') },
    ] as const;
    expect(activeSeconds(at('10:00:00'), events)).toBe(5415);
  });

  it('adds up every stretch of a searcher who joined again, without the time away', () => {
    const events = [
      { type: 'participant.ended', occurredAt: at('11:00:00') },
      { type: 'participant.joined', occurredAt: at('14:00:00') },
      { type: 'participant.ended', occurredAt: at('14:20:00') },
    ] as const;
    expect(activeSeconds(at('10:00:00'), events)).toBe(3600 + 1200);
  });

  it('is zero when no end was recorded', () => {
    expect(activeSeconds(at('10:00:00'), [])).toBe(0);
  });
});
