import { describe, expect, it } from 'vitest';
import { nearestMission } from '.';

const at = (id: string, x: number, y: number) => ({ mission: id, x, y });

describe('nearestMission', () => {
  it('takes a tap within half a touch target of a dot', () => {
    expect(nearestMission({ x: 100, y: 100 }, [at('a', 121, 100)])).toBe('a');
  });

  it('takes nothing for a tap farther than that', () => {
    expect(nearestMission({ x: 100, y: 100 }, [at('a', 123, 100)])).toBeNull();
    expect(nearestMission({ x: 100, y: 100 }, [])).toBeNull();
  });

  it('picks the closest of crowded dots, whichever is drawn on top', () => {
    const dots = [at('a', 100, 100), at('b', 112, 100), at('c', 106, 118)];
    expect(nearestMission({ x: 101, y: 101 }, dots)).toBe('a');
    expect(nearestMission({ x: 111, y: 99 }, dots)).toBe('b');
  });

  it('picks the dot on top of two in one place', () => {
    expect(nearestMission({ x: 0, y: 0 }, [at('under', 0, 0), at('over', 0, 0)])).toBe('over');
  });
});
