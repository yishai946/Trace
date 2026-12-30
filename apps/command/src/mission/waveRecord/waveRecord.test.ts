import { beforeEach, describe, expect, it } from 'vitest';
import { dismissNextWave, readWave, recordWave } from '.';

describe('the record of saved waves', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the areas of every wave of the mission alone', () => {
    recordWave('m1', ['a']);
    recordWave('m1', ['b']);
    expect(readWave('m1')).toEqual({ ids: ['a', 'b'], dismissed: false });
    expect(readWave('m2')).toBeNull();
  });

  it('holds "not now" until another wave is saved', () => {
    recordWave('m1', ['a']);
    dismissNextWave('m1');
    expect(readWave('m1')?.dismissed).toBe(true);
    recordWave('m1', ['b']);
    expect(readWave('m1')?.dismissed).toBe(false);
  });

  it('reads nothing from a broken value', () => {
    localStorage.setItem('trace.wave.m1', '{');
    expect(readWave('m1')).toBeNull();
  });
});
