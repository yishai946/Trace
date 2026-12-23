import type { Participant } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { isSearching } from './participantStatus';

const of = (status: Participant['status'], taskStatus: Participant['taskStatus']) =>
  isSearching({ status, taskStatus });

describe('isSearching', () => {
  it('is true only for an assigned searcher whose search task is running', () => {
    expect(of('assigned', 'searching')).toBe(true);
    expect(of('assigned', 'paused')).toBe(false);
    expect(of('assigned', 'ready')).toBe(false);
    expect(of('assigned', 'finished')).toBe(false);
    expect(of('available', null)).toBe(false);
    expect(of('ended', 'searching')).toBe(false);
  });
});
