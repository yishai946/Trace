/** What queues the calculation of a mission's probability map, once per mission however many changes asked for it. */
export interface ProbabilityScheduler {
  schedule(missionId: string): Promise<void>;
}
