/** A probability as a percent: two decimals when it is small, so a cell of 0.04% does not read as 0. */
export function percentOf(p: number): string {
  const value = p * 100;
  if (value === 0) return '0%';
  if (value < 0.01) return 'פחות מ־0.01%';
  const digits = value < 1 ? 2 : value < 10 ? 1 : 0;
  return `${Number(value.toFixed(digits))}%`;
}
