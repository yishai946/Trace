import { Grid } from './grid';

/** How much each pixel weighs: the search time it holds. */
export type Weight = Float64Array;

function sortedAlongMajorAxis(pixels: readonly number[], width: number, weight: Weight): number[] {
  let [total, mx, my] = [0, 0, 0];
  for (const at of pixels) {
    const w = weight[at] ?? 0;
    total += w;
    mx += w * (at % width);
    my += w * Math.floor(at / width);
  }
  [mx, my] = total > 0 ? [mx / total, my / total] : [0, 0];
  let [xx, xy, yy] = [0, 0, 0];
  for (const at of pixels) {
    const [dx, dy] = [(at % width) - mx, Math.floor(at / width) - my];
    xx += dx * dx;
    xy += dx * dy;
    yy += dy * dy;
  }
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const along = (at: number) => (at % width) * cos + Math.floor(at / width) * sin;
  return [...pixels].sort((a, b) => along(a) - along(b) || a - b);
}

/** Cuts a piece of ground straight across its long side into `parts` compact pieces of about the same search time. */
export function bisect(pixels: readonly number[], parts: number, width: number, weight: Weight): number[][] {
  if (parts <= 1 || pixels.length < 2) return [[...pixels]];
  const sorted = sortedAlongMajorAxis(pixels, width, weight);
  const total = sorted.reduce((sum, at) => sum + (weight[at] ?? 0), 0);
  const left = Math.floor(parts / 2);
  let [seen, cut] = [0, 0];
  while (cut < sorted.length - 1 && seen + (weight[sorted[cut] ?? 0] ?? 0) <= (total * left) / parts) {
    seen += weight[sorted[cut] ?? 0] ?? 0;
    cut += 1;
  }
  cut = Math.min(sorted.length - 1, Math.max(1, cut));
  return [
    ...bisect(sorted.slice(0, cut), left, width, weight),
    ...bisect(sorted.slice(cut), parts - left, width, weight),
  ];
}

/**
 * Cuts every piece whose search time is above `cap` into the fewest equal parts at or under it, and gives each part a
 * class of its own (from `first` up), so the pieces are numbered again part by part. Returns the classes to use.
 */
export function cutLarge(
  labels: Grid,
  count: number,
  { cap, weight, classes }: { cap: number; weight: Weight; classes: Grid },
): Grid {
  const members: number[][] = Array.from({ length: count + 1 }, () => []);
  for (let at = 0; at < labels.data.length; at++) members[labels.data[at] ?? 0]?.push(at);
  const result = new Grid(labels.width, labels.height);
  result.data.set(classes.data);
  let next = 2;
  members.forEach((pixels, label) => {
    const cost = pixels.reduce((sum, at) => sum + (weight[at] ?? 0), 0);
    if (label === 0 || cost <= cap * 1.2) return;
    for (const part of bisect(pixels, Math.ceil(cost / cap), labels.width, weight)) {
      for (const at of part) result.data[at] = next;
      next += 1;
    }
  });
  return result;
}
