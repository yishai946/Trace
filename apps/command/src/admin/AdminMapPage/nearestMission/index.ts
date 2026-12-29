import { size } from '@trace/design';

interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * The mission a tap on the map means: the one whose dot centre is closest, within a touch target around it. A dot is
 * smaller than a finger, and giving each its own larger area would let one dot cover its neighbour.
 * Dots are given in drawing order, so of two in one place the one on top wins.
 */
export function nearestMission<T>(tap: ScreenPoint, dots: (ScreenPoint & { mission: T })[]): T | null {
  let found: T | null = null;
  let best = size.touchTarget / 2;
  for (const dot of dots) {
    const distance = Math.hypot(dot.x - tap.x, dot.y - tap.y);
    if (distance > best) continue;
    best = distance;
    found = dot.mission;
  }
  return found;
}
