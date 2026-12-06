/** One GPS fix as the coverage count keeps it between batches (`participations.coverage_sample`). */
export interface CoverageSample {
  position: [number, number];
  /** Milliseconds since the epoch. */
  recordedAt: number;
  accuracy: number | null;
  context: 'search' | 'safety';
}
