/** What queues the loading of a mission's terrain, once per mission however many changes asked for it. */
export interface TerrainScheduler {
  schedule(missionId: string): Promise<void>;
}
