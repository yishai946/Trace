/** A monotone cubic Hermite curve (Fritsch-Carlson) through points with rising x and non-decreasing y. */
export interface MonotoneCurve {
  /** Value at x, for x between the first and the last point. */
  value(x: number): number;
  /** Slope dy/dx at x, for x between the first and the last point. */
  slope(x: number): number;
  /** Slope at the first and the last point. */
  firstSlope: number;
  lastSlope: number;
}

function endSlope(h0: number, h1: number, d0: number, d1: number): number {
  const slope = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
  if (Math.sign(slope) !== Math.sign(d0)) return 0;
  if (Math.sign(d0) !== Math.sign(d1) && Math.abs(slope) > 3 * Math.abs(d0)) return 3 * d0;
  return slope;
}

/** Options: the slope at the first and the last point is held at least this, as far as monotony allows (3 times the segment's slope). */
export interface MonotoneOptions {
  minFirstSlope?: number;
  minLastSlope?: number;
}

function interiorSlope(left: number, right: number, hLeft: number, hRight: number): number {
  if (left * right <= 0) return 0;
  const wLeft = 2 * hRight + hLeft;
  const wRight = hRight + 2 * hLeft;
  return (wLeft + wRight) / (wLeft / left + wRight / right);
}

function holdAtLeast(slope: number, minimum: number | undefined, delta: number): number {
  if (minimum === undefined) return slope;
  return Math.min(Math.max(slope, minimum), 2.99 * delta);
}

function at(values: readonly number[], index: number): number {
  return values[index] ?? 0;
}

function slopesOf(h: number[], delta: number[], options: MonotoneOptions): number[] {
  const n = h.length + 1;
  const slopes = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    slopes[i] = interiorSlope(at(delta, i - 1), at(delta, i), at(h, i - 1), at(h, i));
  }
  const first = endSlope(at(h, 0), at(h, 1), at(delta, 0), at(delta, 1));
  slopes[0] = holdAtLeast(first, options.minFirstSlope, at(delta, 0));
  const last = endSlope(at(h, n - 2), at(h, n - 3), at(delta, n - 2), at(delta, n - 3));
  slopes[n - 1] = holdAtLeast(last, options.minLastSlope, at(delta, n - 2));
  return slopes;
}

export function monotoneCurve(
  xs: readonly number[],
  ys: readonly number[],
  options: MonotoneOptions = {},
): MonotoneCurve {
  const n = xs.length;
  const h = xs.slice(1).map((x, i) => x - at(xs, i));
  const delta = ys.slice(1).map((y, i) => (y - at(ys, i)) / at(h, i));
  const slopes = slopesOf(h, delta, options);

  function evaluate(x: number): { t: number; i: number; width: number } {
    let i = n - 2;
    for (let k = 0; k < n - 2; k++) {
      if (x < at(xs, k + 1)) {
        i = k;
        break;
      }
    }
    const width = at(h, i);
    return { t: (x - at(xs, i)) / width, i, width };
  }

  return {
    value(x) {
      const { t, i, width } = evaluate(x);
      const t2 = t * t;
      const t3 = t2 * t;
      return (
        (2 * t3 - 3 * t2 + 1) * at(ys, i) +
        (t3 - 2 * t2 + t) * width * at(slopes, i) +
        (-2 * t3 + 3 * t2) * at(ys, i + 1) +
        (t3 - t2) * width * at(slopes, i + 1)
      );
    },
    slope(x) {
      const { t, i, width } = evaluate(x);
      const t2 = t * t;
      return (
        ((6 * t2 - 6 * t) * (at(ys, i) - at(ys, i + 1))) / width +
        (3 * t2 - 4 * t + 1) * at(slopes, i) +
        (3 * t2 - 2 * t) * at(slopes, i + 1)
      );
    },
    firstSlope: at(slopes, 0),
    lastSlope: at(slopes, n - 1),
  };
}
