import type { z } from 'zod';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { removeMapPacks } from '../mapPack';

/** The pieces of the offline package (`map` is the base map's tile pack, kept by MapLibre), saved one by one so an interrupted download can resume (UC-F03). */
export type OfflineStep = 'mission' | 'photo' | 'polygons' | 'map' | 'reports' | 'scanRoute';

export interface StepContent {
  json?: unknown;
  bytes?: Uint8Array<ArrayBuffer>;
  contentType?: string;
}

let opened: Promise<SQLiteDatabase> | null = null;
/** Raised by every clear, so a save that began before it cannot write after it. */
let epoch = 0;

/** Changes whenever the packages are cleared, so a late write can tell that its package is gone. */
export const packageEpoch = () => epoch;

function database(): Promise<SQLiteDatabase> {
  opened ??= openDatabaseAsync('trace-offline.db')
    .then(async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS offline_steps (
          mission_id TEXT NOT NULL,
          step TEXT NOT NULL,
          json TEXT,
          bytes BLOB,
          content_type TEXT,
          saved_at INTEGER NOT NULL,
          PRIMARY KEY (mission_id, step)
        );
      `);
      return db;
    })
    .catch((error: unknown) => {
      opened = null;
      throw error;
    });
  return opened;
}

/** Saves one step of a mission's package. The step counts as saved only once this resolves. */
export async function saveStep(missionId: string, step: OfflineStep, content: StepContent): Promise<void> {
  const started = epoch;
  const db = await database();
  if (started !== epoch) throw new Error('The offline package was cleared');
  await db.runAsync(
    'INSERT OR REPLACE INTO offline_steps (mission_id, step, json, bytes, content_type, saved_at) VALUES (?, ?, ?, ?, ?, ?)',
    missionId,
    step,
    content.json === undefined ? null : JSON.stringify(content.json),
    content.bytes ?? null,
    content.contentType ?? null,
    Date.now(),
  );
}

const isStep = (value: unknown): value is OfflineStep =>
  value === 'mission' ||
  value === 'photo' ||
  value === 'polygons' ||
  value === 'map' ||
  value === 'reports' ||
  value === 'scanRoute';

/** The steps of the mission's package that are saved. */
export async function savedSteps(missionId: string): Promise<OfflineStep[]> {
  const db = await database();
  const rows = await db.getAllAsync<{ step: unknown }>(
    'SELECT step FROM offline_steps WHERE mission_id = ?',
    missionId,
  );
  return rows.map((row) => row.step).filter(isStep);
}

/** A saved JSON step, checked against its schema; null when it is not saved or no longer fits (so it is downloaded again). */
export async function loadStep<S extends z.ZodType>(
  missionId: string,
  step: OfflineStep,
  schema: S,
): Promise<z.infer<S> | null> {
  const db = await database();
  const row = await db.getFirstAsync<{ json: string | null }>(
    'SELECT json FROM offline_steps WHERE mission_id = ? AND step = ?',
    missionId,
    step,
  );
  if (!row?.json) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(row.json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** The saved photo of the missing person; null when the mission has none or it is not saved. */
export async function loadPhoto(missionId: string): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const db = await database();
  const row = await db.getFirstAsync<{ bytes: Uint8Array | null; content_type: string | null }>(
    "SELECT bytes, content_type FROM offline_steps WHERE mission_id = ? AND step = 'photo'",
    missionId,
  );
  return row?.bytes ? { bytes: row.bytes, contentType: row.content_type ?? 'application/octet-stream' } : null;
}

/** Drops the packages of every mission but this one: a searcher is in one mission at a time. */
export async function keepOnly(missionId: string): Promise<void> {
  const db = await database();
  await db.runAsync('DELETE FROM offline_steps WHERE mission_id <> ?', missionId);
  await removeMapPacks(missionId).catch(() => undefined);
}

/** Drops every saved package, on sign-out: the missing person's details belong to this searcher's mission only. */
export async function clearOfflinePackages(): Promise<void> {
  epoch += 1;
  const db = await database();
  await db.runAsync('DELETE FROM offline_steps');
  await removeMapPacks().catch(() => undefined);
}

/** Saves the reports list the searcher last saw (UC-F11). Unlike the package steps it is rewritten whenever the list changes. */
export async function saveReports(missionId: string, reports: unknown): Promise<void> {
  try {
    await saveStep(missionId, 'reports', { json: reports });
  } catch {
    // The copy on the phone stays as it was; the screen already has the list.
  }
}

/** Saves the searcher's own scan route as they last saw it (#696), rewritten whenever it changes, as the reports are. */
export async function saveScanRoute(missionId: string, route: unknown): Promise<void> {
  try {
    await saveStep(missionId, 'scanRoute', { json: route });
  } catch {
    // The copy on the phone stays as it was; the map already has the route.
  }
}

/** Replaces a step that is already saved with a newer answer from the server; a step not saved yet is left to the download. */
export async function refreshStep(missionId: string, step: 'mission' | 'polygons', json: unknown): Promise<void> {
  try {
    if ((await savedSteps(missionId)).includes(step)) await saveStep(missionId, step, { json });
  } catch {
    // The copy on the phone stays as it was; the screen already has the server's answer.
  }
}
