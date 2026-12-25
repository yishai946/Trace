/**
 * The area of the part of a disc of radius `rho`, whose middle is `d` from the origin, that lies within `r` of the
 * origin. A cell is taken as the disc of the same area, so the part of a cell inside a distance ring changes smoothly as
 * the ring's edge moves.
 */
export function discWithin(r: number, d: number, rho: number): number {
  if (r <= 0 || rho <= 0) return 0;
  if (d >= r + rho) return 0;
  if (d + rho <= r) return Math.PI * rho * rho;
  if (d + r <= rho) return Math.PI * r * r;
  const cosR = Math.min(1, Math.max(-1, (d * d + r * r - rho * rho) / (2 * d * r)));
  const cosRho = Math.min(1, Math.max(-1, (d * d + rho * rho - r * r) / (2 * d * rho)));
  const kite = (-d + r + rho) * (d + r - rho) * (d - r + rho) * (d + r + rho);
  return r * r * Math.acos(cosR) + rho * rho * Math.acos(cosRho) - 0.5 * Math.sqrt(Math.max(0, kite));
}
