/**
 * The areas this browser saved from waves of the smart split, per mission. The next wave is offered only once such areas
 * are taken, and "not now" holds until another wave is saved.
 */
interface WaveRecord {
  ids: string[];
  dismissed: boolean;
}

const keyOf = (missionId: string) => `trace.wave.${missionId}`;

export function readWave(missionId: string): WaveRecord | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(keyOf(missionId)) ?? 'null');
    if (typeof stored !== 'object' || stored === null || !('ids' in stored) || !Array.isArray(stored.ids)) return null;
    return {
      ids: stored.ids.filter((id): id is string => typeof id === 'string'),
      dismissed: 'dismissed' in stored && stored.dismissed === true,
    };
  } catch {
    return null;
  }
}

function write(missionId: string, record: WaveRecord): void {
  try {
    localStorage.setItem(keyOf(missionId), JSON.stringify(record));
  } catch {
    // Without storage the next wave is offered from the menu only.
  }
}

/** Adds the areas of a saved wave; the offer of the one after it starts over. */
export function recordWave(missionId: string, ids: readonly string[]): void {
  write(missionId, { ids: [...(readWave(missionId)?.ids ?? []), ...ids], dismissed: false });
}

export function dismissNextWave(missionId: string): void {
  const record = readWave(missionId);
  if (record) write(missionId, { ...record, dismissed: true });
}
