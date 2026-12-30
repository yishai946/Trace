import { describe, expect, it } from 'vitest';
import { moveMessage } from '.';

describe('moveMessage', () => {
  it('names the polygon the searcher moves to', () => {
    expect(moveMessage('7 · צפון')).toContain('לעבור לאזור 7 · צפון');
  });

  it('sends back to the rally point without a polygon', () => {
    expect(moveMessage(null)).toContain('לנקודת הכינוס');
  });
});
