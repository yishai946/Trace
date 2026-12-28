import type { CurrentFix } from '../../location/useCurrentFix';

/** The fixes the position is averaged over: this many, and no older than the window below. */
export const SMOOTHING_FIXES = 3;
export const SMOOTHING_WINDOW_MS = 20_000;

/** Keeps the newest fixes within the window, so one jumpy fix does not move the guidance (#1032). */
export function pushFix(recent: readonly CurrentFix[], fix: CurrentFix): CurrentFix[] {
  return [...recent.filter((f) => fix.at - f.at <= SMOOTHING_WINDOW_MS && f.at < fix.at), fix].slice(-SMOOTHING_FIXES);
}

/** The mean of the fixes' positions, weighting each by how precise it is. Null for none. */
export function smoothedPosition(fixes: readonly CurrentFix[]): CurrentFix['position'] | null {
  if (fixes.length === 0) return null;
  const weights = fixes.map((f) => 1 / Math.max(f.accuracy ?? 10, 3) ** 2);
  const total = weights.reduce((a, b) => a + b, 0);
  const mean = (axis: 0 | 1) => fixes.reduce((sum, f, i) => sum + f.position[axis] * (weights[i] ?? 0), 0) / total;
  return [mean(0), mean(1)];
}
