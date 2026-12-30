export type Range = readonly [number, number];

/** A range as it applies now: both ends inside the bounds, which move as the search goes on. */
export function clampRange([min, max]: Range, [low, high]: Range): Range {
  const clamp = (value: number) => Math.min(high, Math.max(low, value));
  return [clamp(min), clamp(max)];
}

/** The ranges with one set; a thumb at its end means no limit there, and a full range is dropped. */
export function rangesWith<K extends string>(
  current: Partial<Record<K, Range>>,
  key: K,
  [min, max]: Range,
  [low, high]: Range,
): Partial<Record<K, Range>> {
  const ranges = { ...current };
  if (min <= low && max >= high) delete ranges[key];
  else ranges[key] = [min <= low ? -Infinity : min, max >= high ? Infinity : max];
  return ranges;
}

/** A range as `10_80` in the address; anything else is no filter. */
export function parseRange(raw: string | null): Range | undefined {
  const [min, max, ...rest] = (raw ?? '').split('_').map((part) => (part === '' ? Number.NaN : Number(part)));
  if (min === undefined || max === undefined || rest.length > 0) return undefined;
  return min <= max ? [min, max] : undefined;
}

export const writeRange = (range: Range | undefined) => (range ? range.join('_') : null);
