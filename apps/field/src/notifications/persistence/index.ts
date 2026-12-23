import { MissionStatus } from '@trace/schemas';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';
import { useSession } from '../../state/session';
import { routes } from '../../navigation/routes';
import { NOTIFICATION_KINDS, useNotificationCenter, type SavedCenter } from '../center';

const Saved = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(NOTIFICATION_KINDS),
      title: z.string(),
      text: z.string(),
      href: z.enum([routes.sos, routes.missingPerson, routes.messages, routes.map]).nullable(),
      occurredAt: z.string(),
    }),
  ),
  read: z.array(z.string()),
  baseline: z.object({ status: MissionStatus, lkp: z.string().nullable() }).nullable(),
  boundary: z.object({ polygonId: z.string(), geometry: z.string() }).nullable().optional(),
});

let opened: Promise<SQLiteDatabase> | null = null;

function database(): Promise<SQLiteDatabase> {
  opened ??= openDatabaseAsync('trace-session.db')
    .then(async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS saved_notifications (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          mission_id TEXT NOT NULL,
          data TEXT NOT NULL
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

/** Every write waits for the one before it, so an older state cannot land after a newer one. */
let writes: Promise<unknown> = Promise.resolve();
function inOrder(task: () => Promise<void>): Promise<void> {
  const result = writes.then(task, task);
  writes = result.catch(() => undefined);
  return result;
}

function save(missionId: string, saved: SavedCenter): Promise<void> {
  return inOrder(async () => {
    const db = await database();
    await db.runAsync(
      'INSERT OR REPLACE INTO saved_notifications (id, mission_id, data) VALUES (1, ?, ?)',
      missionId,
      JSON.stringify(saved),
    );
  }).catch(() => undefined);
}

/** Forgets the saved notifications: the searcher left the mission or signed out. Never throws. */
export function clearSavedNotifications(): Promise<void> {
  return inOrder(async () => {
    const db = await database();
    await db.runAsync('DELETE FROM saved_notifications');
  }).catch(() => undefined);
}

/** The saved notifications of the mission, null when there are none, undefined when the device could not be read. */
async function load(missionId: string): Promise<SavedCenter | null | undefined> {
  try {
    await writes;
    const db = await database();
    const row = await db.getFirstAsync<{ mission_id: string; data: string }>(
      'SELECT mission_id, data FROM saved_notifications WHERE id = 1',
    );
    if (!row || row.mission_id !== missionId) return null;
    const saved = Saved.safeParse(JSON.parse(row.data));
    return saved.success ? saved.data : null;
  } catch {
    return undefined;
  }
}

/** The mission whose saved notifications are in memory; nothing is written before that, or it would wipe them. */
let restoredFor: string | null = null;
let restoring: { missionId: string; done: Promise<void> } | null = null;

/** Forgets that a mission was restored: the next one starts from the device again. */
export function forgetRestored(): void {
  restoredFor = null;
  restoring = null;
}

/** Puts the notifications saved for the mission into the center once; a failure to read leaves it as it is. */
export function restoreNotifications(missionId: string): Promise<void> {
  if (restoredFor === missionId) return Promise.resolve();
  if (restoring?.missionId === missionId) return restoring.done;
  const done = load(missionId).then((saved) => {
    if (restoring?.missionId !== missionId) return;
    // A device that could not be read is not "nothing saved": nothing is written over it, and the next call tries again.
    if (saved === undefined) {
      restoring = null;
      return;
    }
    // Marked first, so the merge below is written too: what was raised before the read finished is kept.
    restoredFor = missionId;
    if (saved) useNotificationCenter.getState().restore(saved);
  });
  restoring = { missionId, done };
  return done;
}

/** Writes the center to the device after every change, for the mission it holds. Returns the way to stop. */
export function startPersisting(): () => void {
  return useNotificationCenter.subscribe(({ items, read, baseline, boundary }) => {
    const { missionId } = useSession.getState();
    if (missionId && restoredFor === missionId) void save(missionId, { items, read, baseline, boundary });
  });
}
