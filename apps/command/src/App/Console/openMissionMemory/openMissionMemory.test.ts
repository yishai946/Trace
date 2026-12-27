import { beforeEach, describe, expect, it } from 'vitest';
import { readOpenMission, writeOpenMission } from '.';

describe('openMissionMemory', () => {
  beforeEach(() => sessionStorage.clear());

  it('remembers the open mission per commander and forgets it on null', () => {
    writeOpenMission('u1', 'm1');
    expect(readOpenMission('u1')).toBe('m1');
    expect(readOpenMission('u2')).toBeNull();
    writeOpenMission('u1', null);
    expect(readOpenMission('u1')).toBeNull();
  });
});
