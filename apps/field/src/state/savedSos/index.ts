import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

/** The SOS send that is not known to have arrived, kept on the device so a restart still says so (#1222). */
export const SavedSos = z.object({
  /** The participation that sent it: it is never said to another searcher, or in another mission. */
  key: z.string(),
  failure: z.enum(['offline', 'ended', 'forbidden', 'refused']).nullable(),
  /** The send is on its way and was not answered yet. */
  pending: z.boolean(),
  unanswered: z.boolean(),
  /** The ids of the SOS list when the send started (#1178). */
  before: z.array(z.string()).optional(),
});
export type SavedSos = z.infer<typeof SavedSos>;

let opened: Promise<SQLiteDatabase> | null = null;

function database(): Promise<SQLiteDatabase> {
  opened ??= openDatabaseAsync('trace-sos.db')
    .then(async (db) => {
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS saved_sos (id INTEGER PRIMARY KEY CHECK (id = 1), sos TEXT NOT NULL);',
      );
      return db;
    })
    .catch((error: unknown) => {
      opened = null;
      throw error;
    });
  return opened;
}

/** Every write waits for the one before it, so an older state cannot land after a newer one. */
let writes: Promise<unknown> = Promise.resolve();

/** Keeps the send as it is now, or forgets it (null). Never throws: the screens hold the state in memory. */
export function saveSos(sos: SavedSos | null): Promise<void> {
  const task = async () => {
    const db = await database();
    if (sos) await db.runAsync('INSERT OR REPLACE INTO saved_sos (id, sos) VALUES (1, ?)', JSON.stringify(sos));
    else await db.runAsync('DELETE FROM saved_sos');
  };
  const result = writes.then(task, task).catch(() => undefined);
  writes = result;
  return result;
}

/** The kept send, or null when there is none or the device cannot read it. */
export async function loadSavedSos(): Promise<SavedSos | null> {
  try {
    await writes;
    const db = await database();
    const row = await db.getFirstAsync<{ sos: string }>('SELECT sos FROM saved_sos WHERE id = 1');
    if (!row) return null;
    const saved = SavedSos.safeParse(JSON.parse(row.sos));
    return saved.success ? saved.data : null;
  } catch {
    return null;
  }
}
