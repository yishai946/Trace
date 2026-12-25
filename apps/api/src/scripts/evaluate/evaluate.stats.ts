/** P(X <= k) for X ~ Binomial(n, p). */
function binomialCdf(k: number, n: number, p: number): number {
  if (k < 0) return 0;
  if (k >= n) return 1;
  let term = (1 - p) ** n;
  let sum = term;
  for (let i = 1; i <= k; i++) {
    term *= ((n - i + 1) / i) * (p / (1 - p));
    sum += term;
  }
  return Math.min(1, sum);
}

/** The p where `f(p)` crosses `target`, for an `f` that rises (`rising`) or falls as p grows. */
function solve(f: (p: number) => number, target: number, rising: boolean): number {
  let [low, high] = [0, 1];
  for (let step = 0; step < 60; step++) {
    const middle = (low + high) / 2;
    if (f(middle) > target === rising) high = middle;
    else low = middle;
  }
  return (low + high) / 2;
}

/** The exact (Clopper-Pearson) confidence interval of a share: `hits` out of `total`; 95% by default. */
export function clopperPearson(hits: number, total: number, confidence = 0.95): { low: number; high: number } {
  if (total <= 0) return { low: 0, high: 1 };
  const tail = (1 - confidence) / 2;
  const low = hits <= 0 ? 0 : solve((p) => 1 - binomialCdf(hits - 1, total, p), tail, true);
  const high = hits >= total ? 1 : solve((p) => binomialCdf(hits, total, p), tail, false);
  return { low, high };
}
