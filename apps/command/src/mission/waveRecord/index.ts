import { useSyncExternalStore } from 'react';

/**
 * The areas this browser saved from the last wave of the smart split, per mission. The next wave is offered only once such areas
 * are taken, and "not now" holds until another wave is saved.
 */
interface WaveRecord {
  ids: string[];
  dismissed: boolean;
}

const keyOf = (missionId: string) => `trace.wave.${missionId}`;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function storedOf(missionId: string): string | null {
  try {
    return localStorage.getItem(keyOf(missionId));
  } catch {
    return null;
  }
}

function parse(value: string | null): WaveRecord | null {
  try {
    const stored: unknown = JSON.parse(value ?? 'null');
    if (typeof stored !== 'object' || stored === null || !('ids' in stored) || !Array.isArray(stored.ids)) return null;
    return {
      ids: stored.ids.filter((id): id is string => typeof id === 'string'),
      dismissed: 'dismissed' in stored && stored.dismissed === true,
    };
  } catch {
    return null;
  }
}

export const readWave = (missionId: string) => parse(storedOf(missionId));

/** The mission's record, read again whenever it is written. */
export function useWave(missionId: string): WaveRecord | null {
  return parse(useSyncExternalStore(subscribe, () => storedOf(missionId)));
}

function write(missionId: string, record: WaveRecord): void {
  try {
    localStorage.setItem(keyOf(missionId), JSON.stringify(record));
  } catch {
    // Without storage the next wave is offered from the menu only.
  }
  for (const listener of listeners) listener();
}

/** Keeps the areas of a saved wave in place of the one before; the offer of the one after it starts over. */
export function recordWave(missionId: string, ids: readonly string[]): void {
  write(missionId, { ids: [...ids], dismissed: false });
}

export function dismissNextWave(missionId: string): void {
  const record = readWave(missionId);
  if (record) write(missionId, { ...record, dismissed: true });
}
