import { describe, expect, it } from 'vitest';
import { formatOpened } from '.';

describe('formatOpened', () => {
  // 20:00 in Israel on 1 November 2026 (winter time, UTC+2).
  const now = new Date('2026-11-01T18:00:00Z');

  it('reads today and yesterday by name, other days by date, in Israel time', () => {
    expect(formatOpened('2026-11-01T09:16:00Z', now)).toBe('היום 11:16');
    expect(formatOpened('2026-10-31T20:40:00Z', now)).toBe('אתמול 22:40');
    expect(formatOpened('2026-10-01T12:05:00Z', now)).toBe('\u200E01/10/2026, 15:05');
    expect(formatOpened('2025-10-01T12:05:00Z', now)).toBe('01/10/2025');
  });

  it('puts a moment after Israel midnight on the next day', () => {
    expect(formatOpened('2026-10-31T22:30:00Z', now)).toBe('היום 00:30');
  });
});
