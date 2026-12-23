import { distance, type Xy } from './planar';
import type { Part } from './sweep';

/** Longest step the walk is cut into, meters: the time of each step uses the ground at its middle. */
export const STEP_METERS = 5;

/** One step of the walk with the time it takes. `part` says which run it belongs to. */
export interface Step {
  from: Xy;
  to: Xy;
  part: number;
  seconds: number;
}

/** The walk as short steps, each with its walking time. */
export function stepsOf(parts: readonly Part[], secondsOf: (from: Xy, to: Xy) => number): Step[] {
  const steps: Step[] = [];
  parts.forEach((part, index) => {
    for (let i = 1; i < part.length; i += 1) {
      const a = part[i - 1];
      const b = part[i];
      if (!a || !b) continue;
      const count = Math.max(1, Math.ceil(distance(a, b) / STEP_METERS));
      for (let k = 0; k < count; k += 1) {
        const from = { x: a.x + ((b.x - a.x) * k) / count, y: a.y + ((b.y - a.y) * k) / count };
        const to = { x: a.x + ((b.x - a.x) * (k + 1)) / count, y: a.y + ((b.y - a.y) * (k + 1)) / count };
        if (distance(from, to) > 0) steps.push({ from, to, part: index, seconds: secondsOf(from, to) });
      }
    }
  });
  return steps;
}

/** One searcher's share of the walk: its runs, each a line of points. */
export interface Share {
  parts: Xy[][];
  seconds: number;
  meters: number;
  steps: Step[];
}

/**
 * Cuts the walk into consecutive shares whose walking times follow the weights: a searcher with weight 1.25 gets a
 * quarter more time than one with 1. A cut may fall inside a stripe; the walk is never reordered.
 */
export function cut(steps: readonly Step[], weights: readonly number[]): Share[] {
  const total = steps.reduce((sum, step) => sum + step.seconds, 0);
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  const shares: Share[] = weights.map(() => ({ parts: [], seconds: 0, meters: 0, steps: [] }));
  let index = 0;
  let boundary = (total * (weights[0] ?? 0)) / weightSum;
  let elapsed = 0;
  let lastPart = -1;
  for (const step of steps) {
    // A step goes to the share its middle falls in, so a share takes no more than half a step too much.
    while (index < weights.length - 1 && elapsed + step.seconds / 2 > boundary) {
      index += 1;
      boundary += (total * (weights[index] ?? 0)) / weightSum;
      lastPart = -1;
    }
    const share = shares[index];
    if (!share) continue;
    const current = share.parts.at(-1);
    if (current && lastPart === step.part) current.push(step.to);
    else share.parts.push([step.from, step.to]);
    lastPart = step.part;
    share.seconds += step.seconds;
    share.meters += distance(step.from, step.to);
    share.steps.push(step);
    elapsed += step.seconds;
  }
  return shares;
}
