import { BANDS } from './bands';

/** One pass of the wave from the last known point to the edge. */
export const PERIOD_MS = 1800;
const PEAK = 0.3;
/** The wave's half width, in rings. */
const WIDTH = 1.5;
/** The light every ring holds when the device asks for reduced motion. */
export const STILL_OPACITY = 0.1;

/** How lit a ring is at a time: the wave starts before the first ring and leaves past the last one. */
export function waveOpacity(band: number, elapsedMs: number): number {
  const front = ((elapsedMs % PERIOD_MS) / PERIOD_MS) * (BANDS - 1 + 2 * WIDTH) - WIDTH;
  return PEAK * Math.max(0, 1 - Math.abs(band - front) / WIDTH);
}
