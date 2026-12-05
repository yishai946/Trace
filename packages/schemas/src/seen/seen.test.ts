import { describe, expect, it } from 'vitest';
import { MARK_SEEN_MAX_IDS, MarkSeenBody } from '.';

const id = '5b1b1f7e-3c52-4a52-9a4b-1d8d9b1f0c11';

describe('MarkSeenBody', () => {
  it('takes a kind and ids', () => {
    expect(MarkSeenBody.parse({ kind: 'sos_ack', ids: [id] })).toEqual({ kind: 'sos_ack', ids: [id] });
  });

  it('refuses an unknown kind, no ids, too many ids and ids that are not uuids', () => {
    expect(MarkSeenBody.safeParse({ kind: 'other', ids: [id] }).success).toBe(false);
    expect(MarkSeenBody.safeParse({ kind: 'seen', ids: [] }).success).toBe(false);
    expect(MarkSeenBody.safeParse({ kind: 'seen', ids: Array(MARK_SEEN_MAX_IDS + 1).fill(id) }).success).toBe(false);
    expect(MarkSeenBody.safeParse({ kind: 'seen', ids: ['x'] }).success).toBe(false);
  });
});
