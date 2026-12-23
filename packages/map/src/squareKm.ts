/** `2.3 קמ״ר`: one digit from a square kilometer up, two from a tenth of one, else three. */
export function formatSquareKm(squareMeters: number): string {
  const km = squareMeters / 1_000_000;
  if (km === 0) return '0 קמ״ר';
  const digits = km >= 1 ? 1 : km >= 0.1 ? 2 : 3;
  return `${Number(km.toFixed(digits))} קמ״ר`;
}
