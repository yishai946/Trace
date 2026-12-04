import { describe, expect, it } from 'vitest';
import { newMessagesLabel } from '.';

describe('newMessagesLabel', () => {
  it('says "one new message" in the singular', () => {
    expect(newMessagesLabel(1)).toBe('הודעה חדשה אחת');
  });

  it('counts several new messages', () => {
    expect(newMessagesLabel(2)).toBe('2 הודעות חדשות');
    expect(newMessagesLabel(11)).toBe('11 הודעות חדשות');
  });
});
