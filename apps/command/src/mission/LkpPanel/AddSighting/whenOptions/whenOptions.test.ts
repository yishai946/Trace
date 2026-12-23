import { describe, expect, it } from 'vitest';
import { observedAtFor, observedAtLabel } from '.';

// 5 December 2026, 21:34 in Israel (UTC+2).
const now = new Date('2026-12-05T19:34:00Z');

describe('observedAtFor', () => {
  it.each([
    ['now', '2026-12-05T21:34'],
    ['m5', '2026-12-05T21:29'],
    ['m15', '2026-12-05T21:19'],
    ['h1', '2026-12-05T20:34'],
  ] as const)('%s reads %s', (when, expected) => {
    expect(observedAtFor(when, '', now)).toBe(expected);
  });

  it('goes back across midnight', () => {
    expect(observedAtFor('h1', '', new Date('2026-12-05T22:30:00Z'))).toBe('2026-12-05T23:30');
  });

  it('keeps an exact entry as typed', () => {
    expect(observedAtFor('exact', '2026-12-04T08:00', now)).toBe('2026-12-04T08:00');
    expect(observedAtFor('exact', '', now)).toBe('');
  });
});

describe('observedAtLabel', () => {
  it('shows the time and the day', () => {
    expect(observedAtLabel('2026-12-05T21:34')).toBe('21:34 · 05/12/2026');
  });

  it('is empty for an empty value', () => {
    expect(observedAtLabel('')).toBe('');
  });
});
